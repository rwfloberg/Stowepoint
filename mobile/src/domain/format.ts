/** Display helpers: staleness, quantities, relative dates. */
import type { ItemUnit } from '../contract/scan';

const DAY = 86_400_000;
export const STALE_AFTER_DAYS = 30;

export function daysSince(iso: string | null, now: Date = new Date()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / DAY));
}

export function relativeAge(iso: string | null, now: Date = new Date()): string {
  const d = daysSince(iso, now);
  if (d === null) return 'never';
  if (d === 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} wk ago`;
  return `${Math.round(d / 30)} mo ago`;
}

export function stalenessLabel(lastScannedAt: string | null, now: Date = new Date()): { label: string; stale: boolean } {
  const d = daysSince(lastScannedAt, now);
  if (d === null) return { label: 'Never scanned', stale: true };
  return { label: `Scanned ${relativeAge(lastScannedAt, now)}`, stale: d > STALE_AFTER_DAYS };
}

export function formatQuantity(quantity: number, unit: ItemUnit): string {
  const q = Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(1);
  if (unit === 'each') return q;
  return `${q} ${quantity === 1 ? unit : pluralUnit(unit)}`;
}

function pluralUnit(unit: ItemUnit): string {
  if (unit === 'box') return 'boxes';
  return `${unit}s`;
}

export function daysUntil(isoDate: string | null, now: Date = new Date()): number | null {
  if (!isoDate) return null;
  const t = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(t)) return null;
  return Math.ceil((t - now.getTime()) / DAY);
}
