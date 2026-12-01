/**
 * Shrink and re-encode a photo before upload. Re-encoding through the
 * manipulator also drops EXIF (including GPS) — a privacy requirement.
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { computeResize } from './imageMath';

export const JPEG_QUALITY = 0.8;

export interface PreparedImage {
  uri: string;
  base64: string;
  width: number;
  height: number;
}

export async function prepareImage(uri: string, width: number, height: number): Promise<PreparedImage> {
  const target = computeResize(width, height);
  const context = ImageManipulator.manipulate(uri);
  if (target.width !== width || target.height !== height) context.resize({ width: target.width, height: target.height });
  const ref = await context.renderAsync();
  const result = await ref.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG, base64: true });
  if (!result.base64) throw new Error('Image encoding failed');
  return { uri: result.uri, base64: result.base64, width: result.width, height: result.height };
}
