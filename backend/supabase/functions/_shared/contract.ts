/**
 * Scan API contract — SOURCE OF TRUTH.
 *
 * `npm run sync:contract` copies this file verbatim to mobile/src/contract/scan.ts.
 * Rules: zod is the only import (no relative imports), so it runs unchanged in
 * Deno (Supabase Edge), Node (tests, dev server) and React Native.
 */
import { z } from 'zod';

// ---------------------------------------------------------------------------
// Shared enums
// ---------------------------------------------------------------------------

export const SCAN_MODES = ['food', 'tools', 'parts', 'general'] as const;
export const ScanModeSchema = z.enum(SCAN_MODES);
export type ScanMode = z.infer<typeof ScanModeSchema>;

export const ITEM_CATEGORIES = [
  'food',
  'beverage',
  'condiment',
  'cleaning',
  'toiletry',
  'linen',
  'galley_gear',
  'tool',
  'spare_part',
  'fastener',
  'electrical',
  'safety',
  'fluid',
  'other',
] as const;
export const ItemCategorySchema = z.enum(ITEM_CATEGORIES);
export type ItemCategory = z.infer<typeof ItemCategorySchema>;

export const ITEM_UNITS = ['each', 'bottle', 'can', 'jar', 'box', 'bag', 'pack', 'roll', 'pair', 'set'] as const;
export const ItemUnitSchema = z.enum(ITEM_UNITS);
export type ItemUnit = z.infer<typeof ItemUnitSchema>;

export const FILL_LEVELS = ['full', 'half', 'low', 'unknown'] as const;
export const FillLevelSchema = z.enum(FILL_LEVELS);
export type FillLevel = z.infer<typeof FillLevelSchema>;

export const IMAGE_QUALITIES = ['good', 'partial', 'poor'] as const;

// ---------------------------------------------------------------------------
// Model output (structured outputs). No numeric bounds here: structured
// outputs do not enforce them, so ranges are clamped in code instead.
// ---------------------------------------------------------------------------

export const ExtractedItemSchema = z.object({
  name: z.string().describe('Generic shopper-style noun phrase, e.g. "ketchup", "oil filter"'),
  brand: z.string().nullable(),
  category: ItemCategorySchema,
  quantity: z.number().describe('Visible count of identical units'),
  unit: ItemUnitSchema,
  size_text: z.string().nullable().describe('Printed size, e.g. "12 oz", "5/8 in"'),
  fill_level: FillLevelSchema.nullable(),
  part_number: z.string().nullable().describe('Only if legible'),
  expiry_date: z.string().nullable().describe('ISO date, only if printed and legible'),
  confidence: z.number().describe('0..1'),
  quantity_is_estimate: z.boolean(),
  notes: z.string().nullable(),
});
export type ExtractedItem = z.infer<typeof ExtractedItemSchema>;

export const ModelScanResultSchema = z.object({
  items: z.array(ExtractedItemSchema),
  scene_summary: z.string(),
  image_quality: z.enum(IMAGE_QUALITIES),
  warnings: z.array(z.string()),
});
export type ModelScanResult = z.infer<typeof ModelScanResultSchema>;

// ---------------------------------------------------------------------------
// HTTP contract: POST /v1/scan
// ---------------------------------------------------------------------------

/** Long edge the app resizes photos to before upload. */
export const IMAGE_LONG_EDGE_PX = 1568;
/** ~2 MB of JPEG once base64-encoded. Anything bigger is rejected with 413. */
export const MAX_IMAGE_BASE64_CHARS = 2_800_000;

export const ScanRequestSchema = z.object({
  client_scan_id: z.uuid(),
  mode: ScanModeSchema,
  context: z.object({
    location_kind: z.string().max(40),
    zone_name: z.string().max(80),
  }),
  image: z.object({
    media_type: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    data_base64: z.string().min(64),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
  locale: z.string().max(35),
  app_version: z.string().max(20),
});
export type ScanRequest = z.infer<typeof ScanRequestSchema>;

export const ScanResponseSchema = z.object({
  scan_id: z.string(),
  model: z.string(),
  items: z.array(ExtractedItemSchema),
  scene: z.object({
    summary: z.string(),
    image_quality: z.enum(IMAGE_QUALITIES),
    warnings: z.array(z.string()),
  }),
  quota: z.object({
    used: z.number(),
    limit: z.number(),
    resets_at: z.string().nullable(),
  }),
  usage: z.object({
    input_tokens: z.number(),
    output_tokens: z.number(),
  }),
});
export type ScanResponse = z.infer<typeof ScanResponseSchema>;

export const ERROR_CODES = [
  'invalid_request',
  'invalid_image',
  'image_too_large',
  'unauthorized',
  'quota_exceeded',
  'no_items',
  'refused',
  'unparseable',
  'rate_limited',
  'upstream_error',
  'scans_disabled',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const ERROR_STATUS: Record<ErrorCode, number> = {
  invalid_request: 400,
  invalid_image: 400,
  image_too_large: 413,
  unauthorized: 401,
  quota_exceeded: 402,
  no_items: 422,
  refused: 422,
  unparseable: 422,
  rate_limited: 429,
  upstream_error: 502,
  scans_disabled: 503,
};

export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
    retryable: z.boolean(),
    retry_after_s: z.number().optional(),
  }),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
