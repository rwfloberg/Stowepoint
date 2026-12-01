/**
 * POST /v1/scan — runtime-agnostic request handler: (Request) => Response.
 * Order of checks (cheapest first, money last):
 *   kill switch → auth → body size → schema → image sanity → burst limit →
 *   global daily cap → quota reservation → recognize → finalize usage
 * Images are never written to disk or storage.
 */
import { IMAGE_QUALITIES, MAX_IMAGE_BASE64_CHARS, ScanRequestSchema, type ExtractedItem, type ScanResponse } from './contract.ts';
import { errorResponse, JSON_HEADERS, ScanError } from './errors.ts';
import type { Meter } from './meter.ts';
import { estimateCostUsd } from './pricing.ts';
import type { RateLimiter } from './rateLimit.ts';
import type { Recognizer } from './recognizer.ts';

export interface HandlerConfig {
  scansEnabled: boolean;
  dailyGlobalCap: number;
}

export interface HandlerDeps {
  /** Returns a stable user id, or null when the caller is not authenticated. */
  authenticate: (req: Request) => Promise<string | null>;
  recognizer: Recognizer;
  meter: Meter;
  limiter: RateLimiter;
  config: HandlerConfig;
  log?: (event: Record<string, unknown>) => void;
  now?: () => number;
}

/** Base64 JSON overhead on top of the image cap. */
const MAX_BODY_CHARS = MAX_IMAGE_BASE64_CHARS + 16_384;

export const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, x-device-id, apikey, x-client-info',
} as const;

const MAGIC: Record<string, (b: Uint8Array) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  'image/webp': (b) => String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP',
};

function looksLikeImage(base64: string, mediaType: string): boolean {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64.slice(0, 4096)) || base64.length % 4 !== 0) return false;
  try {
    const head = Uint8Array.from(atob(base64.slice(0, 24)), (ch) => ch.charCodeAt(0));
    return MAGIC[mediaType]?.(head) ?? false;
  } catch {
    return false;
  }
}

function secondsUntilUtcMidnight(nowMs: number): number {
  const next = new Date(nowMs);
  next.setUTCHours(24, 0, 0, 0);
  return Math.ceil((next.getTime() - nowMs) / 1000);
}

/** Never trust model numbers blindly: clamp to sane ranges. */
function sanitizeItem(item: ExtractedItem): ExtractedItem {
  return {
    ...item,
    name: item.name.trim().slice(0, 120),
    quantity: Number.isFinite(item.quantity) ? Math.min(Math.max(item.quantity, 0), 9999) : 1,
    confidence: Number.isFinite(item.confidence) ? Math.min(Math.max(item.confidence, 0), 1) : 0.5,
  };
}

async function handle(req: Request, deps: HandlerDeps): Promise<Response> {
  const now = deps.now ?? Date.now;
  const started = now();

  if (req.method !== 'POST') throw new ScanError('invalid_request', 'Use POST.');
  if (!deps.config.scansEnabled) throw new ScanError('scans_disabled', 'Scanning is paused for maintenance.', true, 600);

  const userId = await deps.authenticate(req);
  if (!userId) throw new ScanError('unauthorized', 'Missing or invalid credentials.');

  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY_CHARS) throw new ScanError('image_too_large', 'Image is too large. Max about 2 MB.');
  const raw = await req.text();
  if (raw.length > MAX_BODY_CHARS) throw new ScanError('image_too_large', 'Image is too large. Max about 2 MB.');

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new ScanError('invalid_request', 'Body must be JSON.');
  }
  const parsed = ScanRequestSchema.safeParse(json);
  if (!parsed.success) {
    const imageIssue = parsed.error.issues.some((i) => i.path[0] === 'image');
    throw new ScanError(imageIssue ? 'invalid_image' : 'invalid_request', imageIssue ? 'Image payload is invalid.' : 'Request does not match the API contract.');
  }
  const body = parsed.data;
  if (body.image.data_base64.length > MAX_IMAGE_BASE64_CHARS) throw new ScanError('image_too_large', 'Image is too large. Max about 2 MB.');
  if (!looksLikeImage(body.image.data_base64, body.image.media_type)) throw new ScanError('invalid_image', 'That file is not a readable image.');

  const wait = deps.limiter.check(userId);
  if (wait > 0) throw new ScanError('rate_limited', 'Too many scans at once. Try again in a moment.', true, wait);

  if ((await deps.meter.globalCountToday()) >= deps.config.dailyGlobalCap) {
    throw new ScanError('scans_disabled', 'Scanning is at capacity for today.', true, secondsUntilUtcMidnight(now()));
  }

  const reservation = await deps.meter.reserve(userId, body.client_scan_id);
  if (!reservation.ok) throw new ScanError('quota_exceeded', `You've used all ${reservation.quota.limit} free scans.`);

  let out;
  try {
    out = await deps.recognizer.recognize({ mode: body.mode, context: body.context, image: body.image });
    if (out.result.items.length === 0) {
      const why = out.result.warnings[0] ?? 'No items were found in this photo.';
      throw new ScanError('no_items', why);
    }
  } catch (e) {
    // Not the user's fault (or nothing found): don't charge the scan.
    if (!reservation.replay) await deps.meter.release(body.client_scan_id);
    throw e;
  }

  await deps.meter.finalize(body.client_scan_id, { model: out.model, inputTokens: out.usage.input_tokens, outputTokens: out.usage.output_tokens });

  deps.log?.({
    event: 'scan',
    mode: body.mode,
    model: out.model,
    items: out.result.items.length,
    image_quality: out.result.image_quality,
    input_tokens: out.usage.input_tokens,
    output_tokens: out.usage.output_tokens,
    est_cost_usd: estimateCostUsd(out.model, out.usage.input_tokens, out.usage.output_tokens),
    replay: reservation.replay,
    ms: now() - started,
  });

  const response: ScanResponse = {
    scan_id: body.client_scan_id,
    model: out.model,
    items: out.result.items.map(sanitizeItem),
    scene: {
      summary: out.result.scene_summary,
      image_quality: IMAGE_QUALITIES.includes(out.result.image_quality) ? out.result.image_quality : 'partial',
      warnings: out.result.warnings.slice(0, 5),
    },
    quota: { used: reservation.quota.used, limit: reservation.quota.limit, resets_at: reservation.quota.resetsAt },
    usage: out.usage,
  };
  return new Response(JSON.stringify(response), { status: 200, headers: JSON_HEADERS });
}

export function createHandler(deps: HandlerDeps): (req: Request) => Promise<Response> {
  return async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
    let res: Response;
    try {
      res = await handle(req, deps);
    } catch (e) {
      if (e instanceof ScanError) {
        res = errorResponse(e);
      } else {
        deps.log?.({ event: 'error', message: e instanceof Error ? e.message : String(e) });
        res = errorResponse(new ScanError('upstream_error', 'Unexpected server error.', true, 20));
      }
    }
    for (const [k, v] of Object.entries(CORS_HEADERS)) res.headers.set(k, v);
    return res;
  };
}
