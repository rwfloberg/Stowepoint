/**
 * Durable storage for scan photos so queued scans survive restarts (native).
 * Web variant: imageStore.web.ts.
 */
import { Directory, File, Paths } from 'expo-file-system';
import type { PreparedImage } from './prepareImage';

function scansDir(): Directory {
  const dir = new Directory(Paths.document, 'scans');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export async function persistScanImage(scanId: string, image: PreparedImage): Promise<string> {
  const dest = new File(scansDir(), `${scanId}.jpg`);
  if (dest.exists) dest.delete();
  await new File(image.uri).copy(dest);
  return dest.uri;
}

export async function readScanImageBase64(uri: string): Promise<string> {
  return new File(uri).base64();
}

export function deleteScanImage(uri: string | null): void {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // best effort
  }
}
