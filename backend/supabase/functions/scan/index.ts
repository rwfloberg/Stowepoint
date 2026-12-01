/**
 * Supabase Edge Function entry (Deno). Thin by design: all logic lives in
 * ../_shared and is tested under Node. Deploy: `npm run deploy` (backend/).
 *
 * Secrets (supabase secrets set ...): ANTHROPIC_API_KEY, and optionally
 * SCAN_MODEL, SCAN_EFFORT, SCAN_FALLBACKS, FREE_SCAN_LIMIT, DAILY_GLOBAL_SCAN_CAP, SCANS_ENABLED.
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.
 */
import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { readConfig } from '../_shared/config.ts';
import { createHandler } from '../_shared/handler.ts';
import { RateLimiter } from '../_shared/rateLimit.ts';
import { AnthropicRecognizer } from '../_shared/recognizer.ts';
import { PostgresMeter, supabaseAuth } from '../_shared/supabase.ts';

const env = (key: string) => Deno.env.get(key);
const config = readConfig(env);
const admin = createClient(env('SUPABASE_URL') ?? '', env('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });

Deno.serve(
  createHandler({
    authenticate: supabaseAuth(admin),
    recognizer: new AnthropicRecognizer({
      client: new Anthropic({ apiKey: env('ANTHROPIC_API_KEY') }),
      model: config.model,
      effort: config.effort,
      fallbacks: config.fallbacks,
    }),
    meter: new PostgresMeter(admin, config.freeScanLimit),
    limiter: new RateLimiter(5, 60_000),
    config,
    log: (event) => console.log(JSON.stringify(event)),
  }),
);
