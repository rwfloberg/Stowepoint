/**
 * Offline-first scan queue. A capture is saved locally as a `queued` scan; the
 * drainer uploads one at a time, using the scan id as the idempotency key, and
 * backs off on retryable errors. Results land in `review` — nothing touches
 * inventory until the user approves it.
 */
import type { LocationKind, Scan } from '../domain/types';
import type { Repository } from '../db/repository';
import { SETTINGS, type QuotaSnapshot } from '../state/settings';
import { ScanClientError, type ScanClient } from './scanClient';

export interface QueueDeps {
  repo: Repository;
  client: ScanClient;
  readImage: (uri: string) => Promise<string>;
  locale: string;
  appVersion: string;
  nowMs?: () => number;
}

export type ProcessOutcome =
  | { status: 'review'; scan: Scan }
  | { status: 'queued'; scan: Scan; code: string }
  | { status: 'failed'; scan: Scan; code: string };

const BASE_BACKOFF_S = 15;
const MAX_BACKOFF_S = 30 * 60;
export const MAX_ATTEMPTS = 8;

export function backoffSeconds(attempts: number, retryAfterS?: number): number {
  if (retryAfterS && retryAfterS > 0) return Math.min(retryAfterS, MAX_BACKOFF_S);
  return Math.min(BASE_BACKOFF_S * 2 ** Math.max(0, attempts - 1), MAX_BACKOFF_S);
}

export async function processScan(deps: QueueDeps, scanId: string): Promise<ProcessOutcome> {
  const { repo, client } = deps;
  const now = () => (deps.nowMs ? deps.nowMs() : Date.now());

  const scan = await repo.getScan(scanId);
  if (!scan) throw new Error(`Scan ${scanId} not found`);
  if (scan.status === 'review' || scan.status === 'applied') return { status: 'review', scan };

  const zone = await repo.getZone(scan.zoneId);
  const location = zone ? await repo.getLocation(zone.locationId) : null;
  if (!zone || !location || !scan.photoUri) {
    const failed = await repo.updateScan(scanId, { status: 'failed', errorCode: 'invalid_request', errorMessage: 'Zone or photo missing' });
    return { status: 'failed', scan: failed!, code: 'invalid_request' };
  }

  const attempts = scan.attempts + 1;
  await repo.updateScan(scanId, { status: 'uploading', attempts });

  try {
    const response = await client.scan({
      client_scan_id: scan.id,
      mode: scan.mode,
      context: { location_kind: location.kind as LocationKind, zone_name: zone.name },
      image: {
        media_type: 'image/jpeg',
        data_base64: await deps.readImage(scan.photoUri),
        width: scan.photoWidth ?? 1,
        height: scan.photoHeight ?? 1,
      },
      locale: deps.locale,
      app_version: deps.appVersion,
    });

    const quota: QuotaSnapshot = {
      used: response.quota.used,
      limit: response.quota.limit,
      resetsAt: response.quota.resets_at,
      updatedAt: new Date(now()).toISOString(),
    };
    await repo.setSetting(SETTINGS.quota, quota);

    const updated = await repo.updateScan(scanId, {
      status: 'review',
      model: response.model,
      resultJson: JSON.stringify(response),
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      errorCode: null,
      errorMessage: null,
      nextAttemptAt: null,
    });
    return { status: 'review', scan: updated! };
  } catch (e) {
    const err =
      e instanceof ScanClientError ? e : new ScanClientError('bad_response', e instanceof Error ? e.message : String(e), false);

    if (err.retryable && attempts < MAX_ATTEMPTS) {
      const next = new Date(now() + backoffSeconds(attempts, err.retryAfterS) * 1000).toISOString();
      const queued = await repo.updateScan(scanId, { status: 'queued', errorCode: err.code, errorMessage: err.message, nextAttemptAt: next });
      return { status: 'queued', scan: queued!, code: err.code };
    }
    const failed = await repo.updateScan(scanId, { status: 'failed', errorCode: err.code, errorMessage: err.message });
    return { status: 'failed', scan: failed!, code: err.code };
  }
}

/** Processes every due queued scan, oldest first, one at a time. */
export async function drainQueue(deps: QueueDeps): Promise<ProcessOutcome[]> {
  const due = await deps.repo.listDueScans();
  const outcomes: ProcessOutcome[] = [];
  for (const scan of due) outcomes.push(await processScan(deps, scan.id));
  return outcomes;
}
