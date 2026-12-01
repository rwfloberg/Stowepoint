/**
 * Scan metering: quota reservation is idempotent per client_scan_id, so a
 * retried upload is never charged twice. Failures that aren't the user's fault
 * release the reservation.
 */

export interface Quota {
  used: number;
  limit: number;
  resetsAt: string | null;
}

export type Reservation = { ok: true; quota: Quota; replay: boolean } | { ok: false; quota: Quota };

export interface UsageRecord {
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export interface Meter {
  reserve(userId: string, clientScanId: string): Promise<Reservation>;
  finalize(clientScanId: string, usage: UsageRecord): Promise<void>;
  release(clientScanId: string): Promise<void>;
  /** Successful + in-flight scans across all users since UTC midnight. */
  globalCountToday(): Promise<number>;
}

type Status = 'reserved' | 'succeeded';

interface Row {
  userId: string;
  status: Status;
  at: number;
  usage?: UsageRecord;
}

/** Process-local meter for the dev server and tests. Production uses Postgres (supabase.ts). */
export class InMemoryMeter implements Meter {
  readonly rows = new Map<string, Row>();

  constructor(
    private readonly freeLimit: number,
    private readonly now: () => number = Date.now,
  ) {}

  private used(userId: string): number {
    let n = 0;
    for (const r of this.rows.values()) if (r.userId === userId) n++;
    return n;
  }

  async reserve(userId: string, clientScanId: string): Promise<Reservation> {
    const existing = this.rows.get(clientScanId);
    if (existing && existing.userId === userId) {
      return { ok: true, replay: true, quota: { used: this.used(userId), limit: this.freeLimit, resetsAt: null } };
    }
    const used = this.used(userId);
    if (used >= this.freeLimit) return { ok: false, quota: { used, limit: this.freeLimit, resetsAt: null } };
    this.rows.set(clientScanId, { userId, status: 'reserved', at: this.now() });
    return { ok: true, replay: false, quota: { used: used + 1, limit: this.freeLimit, resetsAt: null } };
  }

  async finalize(clientScanId: string, usage: UsageRecord): Promise<void> {
    const row = this.rows.get(clientScanId);
    if (row) this.rows.set(clientScanId, { ...row, status: 'succeeded', usage });
  }

  async release(clientScanId: string): Promise<void> {
    const row = this.rows.get(clientScanId);
    if (row?.status === 'reserved') this.rows.delete(clientScanId);
  }

  async globalCountToday(): Promise<number> {
    const midnight = new Date(this.now());
    midnight.setUTCHours(0, 0, 0, 0);
    let n = 0;
    for (const r of this.rows.values()) if (r.at >= midnight.getTime()) n++;
    return n;
  }
}
