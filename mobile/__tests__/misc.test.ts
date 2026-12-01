import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { APP_NAME } from '../src/config/brand';
import { csvCell, toCsv, toJson } from '../src/domain/exportData';
import { formatQuantity, relativeAge, stalenessLabel } from '../src/domain/format';
import type { ItemWithPlace } from '../src/domain/types';
import { computeResize } from '../src/scan/imageMath';
import { RemoteScanClient } from '../src/scan/remoteScanClient';
import { ScanClientError } from '../src/scan/scanClient';

describe('computeResize', () => {
  it('scales the long edge down to 1568 and keeps aspect ratio', () => {
    expect(computeResize(3024, 4032)).toEqual({ width: 1176, height: 1568 });
    expect(computeResize(4032, 3024)).toEqual({ width: 1568, height: 1176 });
  });
  it('never upscales', () => {
    expect(computeResize(800, 600)).toEqual({ width: 800, height: 600 });
  });
  it('rejects bad input', () => {
    expect(() => computeResize(0, 10)).toThrow();
  });
});

describe('format', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  it('describes staleness', () => {
    expect(stalenessLabel(null, now)).toEqual({ label: 'Never scanned', stale: true });
    expect(stalenessLabel('2026-11-27T00:00:00Z', now)).toEqual({ label: 'Scanned 4 days ago', stale: false });
    expect(stalenessLabel('2026-10-01T00:00:00Z', now).stale).toBe(true);
    expect(relativeAge('2026-11-30T00:00:00Z', now)).toBe('yesterday');
  });
  it('formats quantities with units', () => {
    expect(formatQuantity(1, 'bottle')).toBe('1 bottle');
    expect(formatQuantity(6, 'can')).toBe('6 cans');
    expect(formatQuantity(2, 'box')).toBe('2 boxes');
    expect(formatQuantity(3, 'each')).toBe('3');
  });
});

describe('export', () => {
  const item = {
    locationName: 'Sea Ray',
    zoneName: 'Fridge',
    name: 'Ketchup, "fancy"',
    brand: '=HYPERLINK("x")',
    category: 'condiment',
    quantity: 2,
    unit: 'bottle',
  } as unknown as ItemWithPlace;

  it('quotes CSV cells and neutralizes formula injection', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('=1+1')).toBe("'=1+1");
    const csv = toCsv([item]);
    expect(csv.split('\r\n')[0]).toMatch(/^location,zone,name,brand/);
    expect(csv).toContain('"Ketchup, ""fancy"""');
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
  it('writes versioned JSON', () => {
    const parsed = JSON.parse(toJson([item], 'Stowpoint', '2026-12-01T00:00:00Z'));
    expect(parsed).toMatchObject({ format: 'stowpoint-export', version: 1, items: [{ name: 'Ketchup, "fancy"' }] });
  });
});

describe('RemoteScanClient', () => {
  const request = {
    client_scan_id: '7b0d8f0e-9a4b-4c2e-8f3a-1f2e3d4c5b6a',
    mode: 'food' as const,
    context: { location_kind: 'boat', zone_name: 'Fridge' },
    image: { media_type: 'image/jpeg' as const, data_base64: 'A'.repeat(100), width: 10, height: 10 },
    locale: 'en-US',
    app_version: '1.0.0',
  };
  const client = (impl: typeof fetch) =>
    new RemoteScanClient({ endpoint: 'http://x/v1/scan', getAuthHeaders: async () => ({ 'x-device-id': 'dev' }), fetchImpl: impl });

  it('maps server errors to typed client errors', async () => {
    const res = new Response(JSON.stringify({ error: { code: 'quota_exceeded', message: 'no', retryable: false } }), { status: 402 });
    await expect(client(async () => res).scan(request)).rejects.toMatchObject({ code: 'quota_exceeded', retryable: false });
  });
  it('treats network failures as offline + retryable', async () => {
    const err = await client(async () => Promise.reject(new TypeError('Network request failed')))
      .scan(request)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ScanClientError);
    expect(err).toMatchObject({ code: 'offline', retryable: true });
  });
  it('rejects responses that break the contract', async () => {
    const res = new Response(JSON.stringify({ hello: 'world' }), { status: 200 });
    await expect(client(async () => res).scan(request)).rejects.toMatchObject({ code: 'bad_response' });
  });
});

describe('branding (acceptance: the product name lives in exactly one file)', () => {
  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
    });
  }
  it('no source file spells out the product name; brand.json does', () => {
    const offenders = files(join(__dirname, '../src')).filter((f) => readFileSync(f, 'utf8').includes(APP_NAME));
    expect(offenders).toEqual([]);
    expect(readFileSync(join(__dirname, '../src/config/brand.json'), 'utf8')).toContain(`"appName": "${APP_NAME}"`);
    expect(readFileSync(join(__dirname, '../app.config.ts'), 'utf8')).not.toContain(APP_NAME);
  });
});
