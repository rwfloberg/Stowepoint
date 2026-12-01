/** Reads backend settings from env (Supabase secrets in prod, .env.local in dev). */
import { DEFAULT_EFFORT, DEFAULT_MODEL, type Effort } from './recognizer.ts';

export interface BackendConfig {
  model: string;
  effort: Effort;
  fallbacks: 'default' | null;
  freeScanLimit: number;
  dailyGlobalCap: number;
  scansEnabled: boolean;
}

const EFFORTS: Effort[] = ['low', 'medium', 'high', 'xhigh', 'max'];

function int(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function readConfig(get: (key: string) => string | undefined): BackendConfig {
  const effort = get('SCAN_EFFORT') as Effort | undefined;
  return {
    model: get('SCAN_MODEL') || DEFAULT_MODEL,
    effort: effort && EFFORTS.includes(effort) ? effort : DEFAULT_EFFORT,
    fallbacks: get('SCAN_FALLBACKS') === 'off' ? null : 'default',
    // 5 lifetime free scans: market-sizing.md §5 recommendation for the Opus default.
    freeScanLimit: int(get('FREE_SCAN_LIMIT'), 5),
    dailyGlobalCap: int(get('DAILY_GLOBAL_SCAN_CAP'), 500),
    scansEnabled: get('SCANS_ENABLED') !== 'false',
  };
}
