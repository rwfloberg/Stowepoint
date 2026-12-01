import type { ScanRequest, ScanResponse } from '../src/contract/scan';
import { seedDemo } from '../src/db/seed';
import { MockScanClient } from '../src/scan/mockScanClient';
import { backoffSeconds, drainQueue, MAX_ATTEMPTS, processScan, type QueueDeps } from '../src/scan/queue';
import { ScanClientError, type ScanClient } from '../src/scan/scanClient';
import { SETTINGS } from '../src/state/settings';
import { testRepo } from './helpers/nodeDriver';

async function setup(client: ScanClient) {
  const t = await testRepo();
  await seedDemo(t.repo);
  const boat = (await t.repo.listLocationSummaries()).find((l) => l.kind === 'boat')!;
  const zone = (await t.repo.listZoneSummaries(boat.id))[0]!;
  const scan = await t.repo.createScan({ zoneId: zone.id, mode: 'food', photoUri: 'file:///scan.jpg', photoWidth: 1200, photoHeight: 1600 });
  const requests: ScanRequest[] = [];
  const deps: QueueDeps = {
    repo: t.repo,
    client: { kind: client.kind, scan: (r) => (requests.push(r), client.scan(r)) },
    readImage: async () => 'A'.repeat(100),
    locale: 'en-US',
    appVersion: '1.0.0',
    nowMs: t.nowMs,
  };
  return { ...t, scan, deps, requests };
}

const failing = (err: ScanClientError): ScanClient => ({ kind: 'remote', scan: async () => Promise.reject(err) });

describe('scan queue', () => {
  it('moves a successful scan to review and stores the result and quota', async () => {
    const { repo, scan, deps, requests } = await setup(new MockScanClient(0));
    const out = await processScan(deps, scan.id);
    expect(out.status).toBe('review');
    const saved = await repo.getScan(scan.id);
    expect(saved?.status).toBe('review');
    expect((JSON.parse(saved!.resultJson!) as ScanResponse).items.length).toBeGreaterThan(5);
    expect(requests[0]).toMatchObject({ client_scan_id: scan.id, mode: 'food', context: { location_kind: 'boat' } });
    expect(await repo.getSetting(SETTINGS.quota, null)).toMatchObject({ used: 1 });
  });

  it('re-queues retryable failures with backoff and keeps the attempt count', async () => {
    const { repo, scan, deps } = await setup(failing(new ScanClientError('offline', 'no network', true)));
    const out = await processScan(deps, scan.id);
    expect(out).toMatchObject({ status: 'queued', code: 'offline' });
    const saved = await repo.getScan(scan.id);
    expect(saved?.attempts).toBe(1);
    expect(Date.parse(saved!.nextAttemptAt!)).toBe(deps.nowMs!() + 15_000);
    expect(await repo.listDueScans()).toHaveLength(0);
  });

  it('honours retry-after from the server', async () => {
    const { repo, scan, deps } = await setup(failing(new ScanClientError('rate_limited', 'slow down', true, 42)));
    await processScan(deps, scan.id);
    expect(Date.parse((await repo.getScan(scan.id))!.nextAttemptAt!)).toBe(deps.nowMs!() + 42_000);
  });

  it('fails permanently on non-retryable errors (e.g. quota)', async () => {
    const { repo, scan, deps } = await setup(failing(new ScanClientError('quota_exceeded', 'no scans left', false)));
    expect(await processScan(deps, scan.id)).toMatchObject({ status: 'failed', code: 'quota_exceeded' });
    expect((await repo.getScan(scan.id))?.status).toBe('failed');
  });

  it('gives up after MAX_ATTEMPTS', async () => {
    const { repo, scan, deps } = await setup(failing(new ScanClientError('upstream_error', 'down', true)));
    await repo.updateScan(scan.id, { attempts: MAX_ATTEMPTS - 1 });
    expect((await processScan(deps, scan.id)).status).toBe('failed');
  });

  it('drains only due scans, oldest first', async () => {
    const { repo, scan, deps, advance } = await setup(new MockScanClient(0));
    await repo.updateScan(scan.id, { nextAttemptAt: new Date(deps.nowMs!() + 60_000).toISOString() });
    expect(await drainQueue(deps)).toHaveLength(0);
    advance(61_000);
    const outcomes = await drainQueue(deps);
    expect(outcomes.map((o) => o.status)).toEqual(['review']);
  });

  it('backoff grows exponentially and is capped', () => {
    expect(backoffSeconds(1)).toBe(15);
    expect(backoffSeconds(2)).toBe(30);
    expect(backoffSeconds(20)).toBe(1800);
    expect(backoffSeconds(3, 5)).toBe(5);
  });
});
