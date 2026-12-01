/**
 * Draft pricing (docs/market-sizing.md §5, Opus 5.5 default).
 * Revisit after the M2 model accuracy/cost bake-off. Enforcement lives on the backend.
 */
export const PRICING = { annual: '$39.99', monthly: '$5.99', freeScans: 5, proScansPerYear: 300 } as const;
