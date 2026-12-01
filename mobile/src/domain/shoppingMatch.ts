/**
 * "Do I have it?" — match free-text shopping lines against inventory.
 */
import { formatQuantity } from './format';
import { nameSimilarity, normalizeName, normalizeTokens } from './normalize';
import type { ItemWithPlace } from './types';

export interface ShoppingLine {
  raw: string;
  query: string;
  wantedQty: number | null;
}

export type HaveStatus = 'have' | 'out' | 'none';

export interface ShoppingMatch {
  line: ShoppingLine;
  status: HaveStatus;
  matches: ItemWithPlace[];
  totalQuantity: number;
}

const MATCH_MIN = 0.6;

/** Splits pasted text ("2x beer, ketchup\n- AA batteries") into lines. */
export function parseShoppingList(text: string): ShoppingLine[] {
  return text
    .split(/[\n,;]+/)
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((raw) => {
      let query = raw.replace(/^[-*•☐☑✓\d.)\s]*(?=\D)/, (m) => (/^\d+\s*x?\s*$/i.test(m.trim()) ? m : m.replace(/[-*•☐☑✓.)]/g, '')));
      let wantedQty: number | null = null;
      const lead = query.match(/^\s*(\d+)\s*(x|×)?\s+/i);
      const trail = query.match(/\s+(x|×)\s*(\d+)\s*$/i);
      if (lead) {
        wantedQty = Number(lead[1]);
        query = query.slice(lead[0].length);
      } else if (trail) {
        wantedQty = Number(trail[2]);
        query = query.slice(0, -trail[0].length);
      }
      return { raw, query: query.trim(), wantedQty };
    })
    .filter((l) => normalizeTokens(l.query).length > 0);
}

function score(query: string, item: ItemWithPlace): number {
  const byName = nameSimilarity(query, item.name);
  const withBrand = item.brand ? nameSimilarity(query, `${item.brand} ${item.name}`) : 0;
  const q = normalizeName(query);
  const byPart = item.partNumber && q && normalizeName(item.partNumber) === q ? 1 : 0;
  return Math.max(byName, withBrand, byPart);
}

export function matchShoppingLine(line: ShoppingLine, items: ItemWithPlace[]): ShoppingMatch {
  const scored = items
    .filter((i) => !i.deletedAt)
    .map((item) => ({ item, s: score(line.query, item) }))
    .filter((x) => x.s >= MATCH_MIN)
    .sort((a, b) => b.s - a.s || b.item.quantity - a.item.quantity);
  const matches = scored.map((x) => x.item);
  const totalQuantity = matches.reduce((sum, i) => sum + i.quantity, 0);
  const status: HaveStatus = matches.length === 0 ? 'none' : totalQuantity > 0 ? 'have' : 'out';
  return { line, status, matches, totalQuantity };
}

export function matchShoppingList(text: string, items: ItemWithPlace[]): ShoppingMatch[] {
  return parseShoppingList(text).map((line) => matchShoppingLine(line, items));
}

/** "2 bottles · Galley fridge" for one place; "Sea Ray 2 · Winnebago 1" when checking everywhere. */
export function describeWhere(match: ShoppingMatch, everywhere: boolean): string {
  const first = match.matches[0];
  if (!first) return '';
  if (!everywhere) {
    const zones = [...new Set(match.matches.map((m) => m.zoneName))];
    return `${formatQuantity(match.totalQuantity, first.unit)} · ${zones.join(', ')}`;
  }
  const byPlace = new Map<string, number>();
  for (const m of match.matches) byPlace.set(m.locationName, (byPlace.get(m.locationName) ?? 0) + m.quantity);
  return [...byPlace.entries()].map(([place, qty]) => `${place} ${qty}`).join(' · ');
}
