import { IMAGE_LONG_EDGE_PX } from '../contract/scan';

/** Target size preserving aspect ratio; never upscales. */
export function computeResize(width: number, height: number, longEdge: number = IMAGE_LONG_EDGE_PX): { width: number; height: number } {
  if (width <= 0 || height <= 0) throw new Error('Invalid image dimensions');
  const scale = Math.min(1, longEdge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
