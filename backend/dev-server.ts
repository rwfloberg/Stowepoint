/**
 * Local scan server (Node). Same handler as production, with dev wiring:
 *  - auth: `x-device-id` header (a UUID the app generates per install)
 *  - meter: in-memory (resets on restart)
 *  - recognizer: Claude if ANTHROPIC_API_KEY is set, otherwise fixtures
 *
 *   npm run dev            # reads .env.local if present
 *   PORT=8787 npm run dev
 */
import Anthropic from '@anthropic-ai/sdk';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { readConfig } from './supabase/functions/_shared/config.ts';
import { createHandler } from './supabase/functions/_shared/handler.ts';
import { InMemoryMeter } from './supabase/functions/_shared/meter.ts';
import { RateLimiter } from './supabase/functions/_shared/rateLimit.ts';
import { AnthropicRecognizer, FixtureRecognizer } from './supabase/functions/_shared/recognizer.ts';

const PORT = Number(process.env.PORT ?? 8787);
const config = readConfig((k) => process.env[k]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const live = Boolean(process.env.ANTHROPIC_API_KEY);
const recognizer = live
  ? new AnthropicRecognizer({ client: new Anthropic(), model: config.model, effort: config.effort, fallbacks: config.fallbacks })
  : new FixtureRecognizer();

const handler = createHandler({
  authenticate: async (req) => {
    const id = req.headers.get('x-device-id');
    return id && UUID.test(id) ? `device:${id.toLowerCase()}` : null;
  },
  recognizer,
  meter: new InMemoryMeter(config.freeScanLimit),
  limiter: new RateLimiter(5, 60_000),
  config,
  log: (event) => console.log(JSON.stringify({ t: new Date().toISOString(), ...event })),
});

const server = createServer(async (req, res) => {
  try {
    const url = req.url ?? '/';
    if (url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true, live, model: live ? config.model : 'fixture' }));
      return;
    }
    if (!url.startsWith('/v1/scan')) {
      res.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ error: { code: 'invalid_request', message: 'Not found', retryable: false } }));
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
    const request = new Request(`http://localhost${url}`, {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
    });
    const response = await handler(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (e) {
    console.error(e);
    res.writeHead(500).end();
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const lan = Object.values(networkInterfaces())
    .flat()
    .find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
  console.log(`Scan server on http://localhost:${PORT}/v1/scan  (${live ? `LIVE: ${config.model}, effort ${config.effort}` : 'fixtures — set ANTHROPIC_API_KEY for real scans'})`);
  if (lan) console.log(`From your iPhone: EXPO_PUBLIC_SCAN_ENDPOINT=http://${lan}:${PORT}/v1/scan`);
  console.log(`Free scans per device: ${config.freeScanLimit} · daily cap: ${config.dailyGlobalCap}`);
});
