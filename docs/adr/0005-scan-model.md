# ADR 0005: Default scan model, Claude Opus 5.5

**Status:** accepted for M1 (2026-12-01, founder decision); revisit after the bake-off.

## Decision

- **Model:** `SCAN_MODEL=claude-opus-5-5`. The founder prioritized label-reading accuracy.
- **Effort:** `SCAN_EFFORT=medium`, the model's default. `low` is the first cost lever to test.
- **Refusal fallback:** server-side refusal fallback is on (`SCAN_FALLBACKS=default`). If the model declines a photo, the API retries on another model in the same call. Turn it off with `SCAN_FALLBACKS=off`.
- **Output:** structured outputs (`betaZodOutputFormat(ModelScanResultSchema)`). The backend clamps numbers, since schemas can't enforce ranges.
- **Free tier:** 5 lifetime free scans (`FREE_SCAN_LIMIT`), per [market-sizing.md](../market-sizing.md) §5.

## Cost (estimated, not yet measured)

A busy fridge photo is about 2.4k tokens in and 2.5k out.

| Model | Price per MTok (in / out) | Per scan |
|---|---|---|
| Opus 5.5 | $4 / $20 | about 6¢ |
| Sonnet 5.5 | $2 / $10 | about 3¢ |
| Haiku 5.5 | $0.10 / $0.50 | about 0.15¢ |

The dev server logs real tokens and `est_cost_usd` for every scan.

## Bake-off protocol (M2)

1. Collect 20+ real photos: 3 fridges, 3 food lockers, 3 tool lockers, 3 spares bins, plus dark, blurred and cluttered cases.
2. For each photo, hand-label the ground truth: item names and counts.
3. Run each photo through Opus, Sonnet and Haiku at `low` and `medium` effort.
4. Score item recall and precision, count accuracy, and part-number accuracy. Record cost per scan.
5. Pick the cheapest setting within 5 points of the best recall. Then update `SCAN_MODEL` and the pricing in `mobile/src/config/pricing.ts`.
