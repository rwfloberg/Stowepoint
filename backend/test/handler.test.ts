import { describe, expect, it, vi } from 'vitest';
import { ERROR_CODES, ErrorResponseSchema, ScanResponseSchema, type ErrorCode } from '../supabase/functions/_shared/contract.ts';
import { ScanError } from '../supabase/functions/_shared/errors.ts';
import { createHandler, type HandlerDeps } from '../supabase/functions/_shared/handler.ts';
import { FIXTURES } from '../supabase/functions/_shared/fixtures.ts';
import { InMemoryMeter } from '../supabase/functions/_shared/meter.ts';
import { RateLimiter } from '../supabase/functions/_shared/rateLimit.ts';
import { FixtureRecognizer, type Recognizer } from '../supabase/functions/_shared/recognizer.ts';

// Smallest valid JPEG-ish payload: correct magic bytes, valid base64.
const JPEG_B64 = Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...new Array(200).fill(0)]).toString('base64');

function body(overrides: Record<string, unknown> = {}) {
  return {
    client_scan_id: crypto.randomUUID(),
    mode: 'food',
    context: { location_kind: 'boat', zone_name: 'Galley fridge' },
    image: { media_type: 'image/jpeg', data_base64: JPEG_B64, width: 1568, height: 1176 },
    locale: 'en-US',
    app_version: '1.0.0',
    ...overrides,
  };
}

function setup(over: Partial<HandlerDeps> = {}, freeLimit = 5) {
  const meter = new InMemoryMeter(freeLimit);
  const deps: HandlerDeps = {
    authenticate: async (req) => req.headers.get('x-user') ?? null,
    recognizer: new FixtureRecognizer(),
    meter,
    limiter: new RateLimiter(100, 60_000),
    config: { scansEnabled: true, dailyGlobalCap: 1000 },
    ...over,
  };
  const handler = createHandler(deps);
  const call = (payload: unknown, init: { user?: string | null; method?: string; raw?: string } = {}) =>
    handler(
      new Request('http://test/v1/scan', {
        method: init.method ?? 'POST',
        headers: { 'content-type': 'application/json', ...(init.user === null ? {} : { 'x-user': init.user ?? 'user-1' }) },
        body: (init.method ?? 'POST') === 'POST' ? (init.raw ?? JSON.stringify(payload)) : undefined,
      }),
    );
  return { call, meter, deps };
}

async function expectError(res: Response, code: ErrorCode, status: number) {
  expect(res.status).toBe(status);
  const json = ErrorResponseSchema.parse(await res.json());
  expect(json.error.code).toBe(code);
  return json.error;
}

const failingRecognizer = (err: Error): Recognizer => ({ recognize: async () => Promise.reject(err) });

describe('POST /v1/scan', () => {
  it('returns a contract-valid response and charges one scan', async () => {
    const { call, meter } = setup();
    const res = await call(body());
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    const json = ScanResponseSchema.parse(await res.json());
    expect(json.items.length).toBeGreaterThan(0);
    expect(json.quota).toEqual({ used: 1, limit: 5, resets_at: null });
    expect(json.model).toBe('fixture');
    expect([...meter.rows.values()][0]?.status).toBe('succeeded');
  });

  it('does not double-charge a retried scan id (idempotency)', async () => {
    const { call } = setup();
    const b = body();
    await call(b);
    const again = ScanResponseSchema.parse(await (await call(b)).json());
    expect(again.quota.used).toBe(1);
  });

  it('answers CORS preflight', async () => {
    const { call } = setup();
    const res = await call(null, { method: 'OPTIONS' });
    expect(res.status).toBe(204);
  });

  // Every error code in the contract is exercised below.
  it('invalid_request: wrong method, bad JSON, bad schema', async () => {
    const { call } = setup();
    await expectError(await call(null, { method: 'GET' }), 'invalid_request', 400);
    await expectError(await call(null, { raw: '{nope' }), 'invalid_request', 400);
    await expectError(await call(body({ mode: 'jewelry' })), 'invalid_request', 400);
    await expectError(await call(body({ client_scan_id: 'not-a-uuid' })), 'invalid_request', 400);
  });

  it('invalid_image: wrong magic bytes or broken base64', async () => {
    const { call } = setup();
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, ...new Array(100).fill(0)]).toString('base64');
    await expectError(await call(body({ image: { media_type: 'image/jpeg', data_base64: png, width: 1, height: 1 } })), 'invalid_image', 400);
    await expectError(await call(body({ image: { media_type: 'image/jpeg', data_base64: '!!!'.repeat(40), width: 1, height: 1 } })), 'invalid_image', 400);
    await expectError(await call(body({ image: { media_type: 'image/gif', data_base64: JPEG_B64, width: 1, height: 1 } })), 'invalid_image', 400);
  });

  it('image_too_large', async () => {
    const { call } = setup();
    const huge = 'A'.repeat(2_900_000);
    await expectError(await call(body({ image: { media_type: 'image/jpeg', data_base64: huge, width: 1, height: 1 } })), 'image_too_large', 413);
  });

  it('unauthorized', async () => {
    const { call } = setup();
    await expectError(await call(body(), { user: null }), 'unauthorized', 401);
  });

  it('quota_exceeded after the free allowance, per user', async () => {
    const { call } = setup({}, 2);
    expect((await call(body())).status).toBe(200);
    expect((await call(body())).status).toBe(200);
    const err = await expectError(await call(body()), 'quota_exceeded', 402);
    expect(err.retryable).toBe(false);
    expect((await call(body(), { user: 'user-2' })).status).toBe(200);
  });

  it('no_items is not charged', async () => {
    const empty: Recognizer = {
      recognize: async () => ({
        result: { items: [], scene_summary: 'dark', image_quality: 'poor', warnings: ['Too dark to see anything.'] },
        model: 'm',
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
    };
    const { call, meter } = setup({ recognizer: empty });
    const err = await expectError(await call(body()), 'no_items', 422);
    expect(err.message).toBe('Too dark to see anything.');
    expect(meter.rows.size).toBe(0);
  });

  it.each([
    ['refused', 422],
    ['unparseable', 422],
  ] as const)('%s from the recognizer is not charged', async (code, status) => {
    const { call, meter } = setup({ recognizer: failingRecognizer(new ScanError(code, 'x')) });
    await expectError(await call(body()), code, status);
    expect(meter.rows.size).toBe(0);
  });

  it('rate_limited: burst limit per user with retry-after', async () => {
    const { call } = setup({ limiter: new RateLimiter(1, 60_000) });
    expect((await call(body())).status).toBe(200);
    const res = await call(body());
    const err = await expectError(res, 'rate_limited', 429);
    expect(err.retryable).toBe(true);
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('upstream_error: unexpected failures are retryable and not charged', async () => {
    const log = vi.fn();
    const { call, meter } = setup({ recognizer: failingRecognizer(new Error('socket hang up')), log });
    const err = await expectError(await call(body()), 'upstream_error', 502);
    expect(err.retryable).toBe(true);
    expect(meter.rows.size).toBe(0);
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ event: 'error' }));
  });

  it('scans_disabled: kill switch and global daily cap', async () => {
    await expectError(await setup({ config: { scansEnabled: false, dailyGlobalCap: 10 } }).call(body()), 'scans_disabled', 503);
    const capped = setup({ config: { scansEnabled: true, dailyGlobalCap: 1 } });
    expect((await capped.call(body())).status).toBe(200);
    const err = await expectError(await capped.call(body(), { user: 'other' }), 'scans_disabled', 503);
    expect(err.retry_after_s).toBeGreaterThan(0);
  });

  it('covers every contract error code', () => {
    // Keep this list in sync with the tests above.
    const tested: ErrorCode[] = [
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
    ];
    expect([...tested].sort()).toEqual([...ERROR_CODES].sort());
  });

  it('clamps out-of-range model numbers', async () => {
    const wild: Recognizer = {
      recognize: async () => ({
        result: {
          items: [{ ...FIXTURES.food.items[0]!, quantity: -3, confidence: 7 }],
          scene_summary: 's',
          image_quality: 'good',
          warnings: [],
        },
        model: 'm',
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
    };
    const json = ScanResponseSchema.parse(await (await setup({ recognizer: wild }).call(body({ mode: 'food' }))).json());
    expect(json.items[0]).toMatchObject({ quantity: 0, confidence: 1 });
  });
});
