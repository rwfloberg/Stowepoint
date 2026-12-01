/**
 * Web variant: no app file system, so photos are kept as data URLs.
 * (Web is a demo/screenshot target, not a shipping platform.)
 */
import type { PreparedImage } from './prepareImage';

export async function persistScanImage(_scanId: string, image: PreparedImage): Promise<string> {
  return `data:image/jpeg;base64,${image.base64}`;
}

export async function readScanImageBase64(uri: string): Promise<string> {
  const comma = uri.indexOf(',');
  return comma >= 0 ? uri.slice(comma + 1) : uri;
}

export function deleteScanImage(_uri: string | null): void {
  // nothing to delete on web
}
