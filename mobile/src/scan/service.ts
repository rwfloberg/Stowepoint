/** Wires the scan queue to the configured client (mock or remote) and storage. */
import { ENV } from '../config/env';
import type { Repository } from '../db/repository';
import type { Scan, ScanMode } from '../domain/types';
import { getOrCreateDeviceId } from '../state/settings';
import { persistScanImage, readScanImageBase64 } from './imageStore';
import { MockScanClient } from './mockScanClient';
import type { PreparedImage } from './prepareImage';
import type { QueueDeps } from './queue';
import { RemoteScanClient } from './remoteScanClient';
import type { ScanClient } from './scanClient';

let client: ScanClient | null = null;

export function getScanClient(repo: Repository): ScanClient {
  if (!client) {
    client =
      ENV.scanMode === 'remote'
        ? new RemoteScanClient({
            endpoint: ENV.scanEndpoint,
            getAuthHeaders: async () => ({ 'x-device-id': await getOrCreateDeviceId(repo) }),
          })
        : new MockScanClient();
  }
  return client;
}

function deviceLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || 'en-US';
  } catch {
    return 'en-US';
  }
}

export function queueDeps(repo: Repository): QueueDeps {
  return {
    repo,
    client: getScanClient(repo),
    readImage: readScanImageBase64,
    locale: deviceLocale(),
    appVersion: ENV.appVersion,
  };
}

/** Saves the prepared photo durably and creates a queued scan for it. */
export async function enqueueScan(repo: Repository, input: { zoneId: string; mode: ScanMode; image: PreparedImage }): Promise<Scan> {
  const id = repo.newId();
  const photoUri = await persistScanImage(id, input.image);
  return repo.createScan({
    id,
    zoneId: input.zoneId,
    mode: input.mode,
    photoUri,
    photoWidth: input.image.width,
    photoHeight: input.image.height,
  });
}
