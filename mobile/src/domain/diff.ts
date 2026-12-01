/**
 * Scan diffing: compare what the AI saw in a zone with what we already have.
 *
 * Rule (build plan §4): an existing item the scan did not see is flagged
 * "not seen" and kept by default — a single photo routinely misses occluded items.
 */
import type { ExtractedItem } from '../contract/scan';
import type { Item } from './types';
import { nameSimilarity, sameBrand } from './normalize';

export const MATCH_THRESHOLD = 0.6;

export type FieldChange =
  | { field: 'quantity'; from: number; to: number }
  | { field: 'brand' | 'sizeText' | 'fillLevel' | 'expiryDate' | 'partNumber'; from: string | null; to: string | null };

export interface NewEntry {
  kind: 'new';
  key: string;
  extracted: ExtractedItem;
}
export interface ChangedEntry {
  kind: 'changed';
  key: string;
  extracted: ExtractedItem;
  item: Item;
  changes: FieldChange[];
}
export interface UnchangedEntry {
  kind: 'unchanged';
  key: string;
  extracted: ExtractedItem;
  item: Item;
}
export interface NotSeenEntry {
  kind: 'not_seen';
  key: string;
  item: Item;
}

export interface ScanDiff {
  added: NewEntry[];
  changed: ChangedEntry[];
  unchanged: UnchangedEntry[];
  notSeen: NotSeenEntry[];
}

function normalizePart(p: string): string {
  return p.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function matchScore(extracted: ExtractedItem, item: Item): number {
  let score = nameSimilarity(extracted.name, item.name);
  const brand = sameBrand(extracted.brand, item.brand);
  if (brand === true) score += 0.1;
  if (brand === false) score -= 0.2;
  if (extracted.part_number && item.partNumber) {
    // Different legible part numbers mean different parts, whatever the name says.
    if (normalizePart(extracted.part_number) !== normalizePart(item.partNumber)) return 0;
    score += 0.3;
  }
  return Math.min(1, score);
}

/** Only fields the scan positively observed count as changes; nulls never erase data. */
export function detectChanges(extracted: ExtractedItem, item: Item): FieldChange[] {
  const changes: FieldChange[] = [];
  const qty = sanitizeQuantity(extracted.quantity);
  if (qty !== item.quantity) changes.push({ field: 'quantity', from: item.quantity, to: qty });

  const pairs: [FieldChange['field'], string | null, string | null][] = [
    ['brand', item.brand, extracted.brand],
    ['sizeText', item.sizeText, extracted.size_text],
    ['fillLevel', item.fillLevel, extracted.fill_level === 'unknown' ? null : extracted.fill_level],
    ['expiryDate', item.expiryDate, extracted.expiry_date],
    ['partNumber', item.partNumber, extracted.part_number],
  ];
  for (const [field, from, to] of pairs) {
    if (field === 'quantity') continue;
    if (to && to !== from && (field !== 'brand' || sameBrand(from, to) !== true)) {
      changes.push({ field, from, to } as FieldChange);
    }
  }
  return changes;
}

export function sanitizeQuantity(q: number): number {
  if (!Number.isFinite(q) || q < 0) return 1;
  return Math.round(q * 100) / 100;
}

export function diffScan(current: Item[], extracted: ExtractedItem[]): ScanDiff {
  const live = current.filter((i) => !i.deletedAt);

  // Score every pair, then greedily take the best matches (each side used once).
  const pairs: { e: number; i: number; score: number }[] = [];
  extracted.forEach((ex, e) =>
    live.forEach((item, i) => {
      const score = matchScore(ex, item);
      if (score >= MATCH_THRESHOLD) pairs.push({ e, i, score });
    }),
  );
  pairs.sort((a, b) => b.score - a.score);

  const usedE = new Set<number>();
  const usedI = new Set<number>();
  const matchOf = new Map<number, number>();
  for (const p of pairs) {
    if (usedE.has(p.e) || usedI.has(p.i)) continue;
    usedE.add(p.e);
    usedI.add(p.i);
    matchOf.set(p.e, p.i);
  }

  const diff: ScanDiff = { added: [], changed: [], unchanged: [], notSeen: [] };
  extracted.forEach((ex, e) => {
    const key = `x${e}`;
    const i = matchOf.get(e);
    if (i === undefined) {
      diff.added.push({ kind: 'new', key, extracted: ex });
      return;
    }
    const item = live[i]!;
    const changes = detectChanges(ex, item);
    if (changes.length) diff.changed.push({ kind: 'changed', key, extracted: ex, item, changes });
    else diff.unchanged.push({ kind: 'unchanged', key, extracted: ex, item });
  });
  live.forEach((item, i) => {
    if (!usedI.has(i)) diff.notSeen.push({ kind: 'not_seen', key: `n${item.id}`, item });
  });
  return diff;
}
