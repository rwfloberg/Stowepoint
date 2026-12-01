/**
 * List prices (USD per million tokens) used only to log an estimated cost per
 * scan for the model bake-off. Source: Anthropic pricing as of 2026-11; verify
 * against the live pricing page before making business decisions.
 */
const PRICES: Record<string, { input: number; output: number }> = {
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
};

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number | null {
  const p = PRICES[model];
  if (!p) return null;
  return Math.round(((inputTokens * p.input + outputTokens * p.output) / 1_000_000) * 100_000) / 100_000;
}
