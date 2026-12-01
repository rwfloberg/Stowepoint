/**
 * Production wiring for Supabase: JWT auth (anonymous sign-ins in M2) and a
 * Postgres-backed meter using the reserve_scan() function from
 * supabase/migrations/0001_metering.sql. Imported only by the Deno entry point.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Meter, Reservation, UsageRecord } from './meter.ts';

export function supabaseAuth(admin: SupabaseClient) {
  return async (req: Request): Promise<string | null> => {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return null;
    const { data, error } = await admin.auth.getUser(token);
    return error || !data.user ? null : data.user.id;
  };
}

interface ReserveRow {
  out_ok: boolean;
  out_replay: boolean;
  out_used: number;
  out_limit: number;
}

export class PostgresMeter implements Meter {
  constructor(
    private readonly db: SupabaseClient,
    private readonly freeLimit: number,
  ) {}

  async reserve(userId: string, clientScanId: string): Promise<Reservation> {
    const { data, error } = await this.db.rpc('reserve_scan', {
      p_user_id: userId,
      p_client_scan_id: clientScanId,
      p_free_limit: this.freeLimit,
    });
    if (error) throw new Error(`reserve_scan failed: ${error.message}`);
    const row = (Array.isArray(data) ? data[0] : data) as ReserveRow | undefined;
    if (!row) throw new Error('reserve_scan returned no row');
    const quota = { used: row.out_used, limit: row.out_limit, resetsAt: null };
    return row.out_ok ? { ok: true, replay: row.out_replay, quota } : { ok: false, quota };
  }

  async finalize(clientScanId: string, usage: UsageRecord): Promise<void> {
    const { error } = await this.db
      .from('scan_usage')
      .update({
        status: 'succeeded',
        model: usage.model,
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        finished_at: new Date().toISOString(),
      })
      .eq('client_scan_id', clientScanId);
    if (error) throw new Error(`finalize failed: ${error.message}`);
  }

  async release(clientScanId: string): Promise<void> {
    await this.db.from('scan_usage').delete().eq('client_scan_id', clientScanId).eq('status', 'reserved');
  }

  async globalCountToday(): Promise<number> {
    const midnight = new Date();
    midnight.setUTCHours(0, 0, 0, 0);
    const { count, error } = await this.db
      .from('scan_usage')
      .select('client_scan_id', { count: 'exact', head: true })
      .gte('created_at', midnight.toISOString());
    if (error) throw new Error(`usage count failed: ${error.message}`);
    return count ?? 0;
  }
}
