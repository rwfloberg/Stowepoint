/**
 * Turns a reviewed scan diff into concrete inventory mutations.
 * Pure: the repository executes the plan inside one transaction, and every
 * mutation records a full "before" snapshot so the scan can be undone exactly.
 */
import type { ExtractedItem } from '../contract/scan';
import type { ScanDiff } from './diff';
import { sanitizeQuantity } from './diff';
import { normalizeName } from './normalize';
import type { Item, ScanItem, Zone } from './types';

/** User edits made on the review screen; any field left out keeps the AI value. */
export type ExtractedEdits = Partial<
  Pick<ExtractedItem, 'name' | 'brand' | 'quantity' | 'unit' | 'category' | 'size_text' | 'expiry_date' | 'part_number'>
>;

export interface ReviewState {
  /** Diff entry keys the user rejected (new / changed / unchanged rows). */
  rejected: Set<string>;
  /** Per-row edits keyed by diff entry key. */
  edits: Record<string, ExtractedEdits>;
  /** Item ids from the "not seen" section the user chose to remove. */
  removeNotSeen: Set<string>;
}

export function emptyReviewState(): ReviewState {
  return { rejected: new Set(), edits: {}, removeNotSeen: new Set() };
}

export interface ScanApplyPlan {
  creates: Item[];
  updates: { before: Item; after: Item }[];
  removes: Item[];
  scanItems: ScanItem[];
}

interface BuildArgs {
  scanId: string;
  zone: Zone;
  diff: ScanDiff;
  review: ReviewState;
  now: string;
  newId: () => string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function merged(ex: ExtractedItem, edits: ExtractedEdits | undefined): ExtractedItem {
  return { ...ex, ...(edits ?? {}) };
}

function clampConfidence(c: number): number {
  return Number.isFinite(c) ? Math.max(0, Math.min(1, c)) : 0.5;
}

export function itemFromExtracted(ex: ExtractedItem, zone: Zone, scanId: string, now: string, id: string): Item {
  const name = ex.name.trim() || 'Unnamed item';
  return {
    id,
    zoneId: zone.id,
    locationId: zone.locationId,
    name,
    nameNorm: normalizeName(name),
    brand: ex.brand?.trim() || null,
    category: ex.category,
    quantity: sanitizeQuantity(ex.quantity),
    unit: ex.unit,
    sizeText: ex.size_text?.trim() || null,
    fillLevel: ex.fill_level && ex.fill_level !== 'unknown' ? ex.fill_level : null,
    expiryDate: ex.expiry_date && ISO_DATE.test(ex.expiry_date) ? ex.expiry_date : null,
    partNumber: ex.part_number?.trim() || null,
    notes: ex.notes?.trim() || null,
    photoUri: null,
    source: 'scan',
    confidence: clampConfidence(ex.confidence),
    lastSeenAt: now,
    lastSeenScanId: scanId,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    dirty: true,
    ownerId: null,
  };
}

/** Applies observed (non-null) fields onto an existing item; user edits win. */
export function itemUpdatedFromExtracted(item: Item, ex: ExtractedItem, scanId: string, now: string): Item {
  const name = ex.name.trim() || item.name;
  return {
    ...item,
    name,
    nameNorm: normalizeName(name),
    brand: ex.brand?.trim() || item.brand,
    category: ex.category ?? item.category,
    quantity: sanitizeQuantity(ex.quantity),
    unit: ex.unit ?? item.unit,
    sizeText: ex.size_text?.trim() || item.sizeText,
    fillLevel: ex.fill_level && ex.fill_level !== 'unknown' ? ex.fill_level : item.fillLevel,
    expiryDate: ex.expiry_date && ISO_DATE.test(ex.expiry_date) ? ex.expiry_date : item.expiryDate,
    partNumber: ex.part_number?.trim() || item.partNumber,
    confidence: clampConfidence(ex.confidence),
    lastSeenAt: now,
    lastSeenScanId: scanId,
    updatedAt: now,
    dirty: true,
  };
}

export function buildApplyPlan({ scanId, zone, diff, review, now, newId }: BuildArgs): ScanApplyPlan {
  const plan: ScanApplyPlan = { creates: [], updates: [], removes: [], scanItems: [] };
  const record = (partial: Omit<ScanItem, 'id' | 'scanId' | 'createdAt'>) =>
    plan.scanItems.push({ id: newId(), scanId, createdAt: now, ...partial });

  for (const entry of diff.added) {
    const ex = merged(entry.extracted, review.edits[entry.key]);
    if (review.rejected.has(entry.key)) {
      record({ itemId: null, rawJson: JSON.stringify(entry.extracted), action: 'rejected', prevJson: null, prevQuantity: null, newQuantity: null });
      continue;
    }
    const item = itemFromExtracted(ex, zone, scanId, now, newId());
    plan.creates.push(item);
    record({ itemId: item.id, rawJson: JSON.stringify(entry.extracted), action: 'added', prevJson: null, prevQuantity: null, newQuantity: item.quantity });
  }

  for (const entry of [...diff.changed, ...diff.unchanged]) {
    const raw = JSON.stringify(entry.extracted);
    if (review.rejected.has(entry.key)) {
      record({ itemId: entry.item.id, rawJson: raw, action: 'rejected', prevJson: null, prevQuantity: null, newQuantity: null });
      continue;
    }
    const edits = review.edits[entry.key];
    const isChange = entry.kind === 'changed' || (edits !== undefined && Object.keys(edits).length > 0);
    const after = isChange
      ? itemUpdatedFromExtracted(entry.item, merged(entry.extracted, edits), scanId, now)
      : { ...entry.item, lastSeenAt: now, lastSeenScanId: scanId, updatedAt: now, dirty: true };
    plan.updates.push({ before: entry.item, after });
    record({
      itemId: entry.item.id,
      rawJson: raw,
      action: isChange ? 'updated' : 'unchanged',
      prevJson: JSON.stringify(entry.item),
      prevQuantity: entry.item.quantity,
      newQuantity: after.quantity,
    });
  }

  for (const entry of diff.notSeen) {
    if (!review.removeNotSeen.has(entry.item.id)) continue;
    plan.removes.push(entry.item);
    record({
      itemId: entry.item.id,
      rawJson: '{}',
      action: 'marked_gone',
      prevJson: JSON.stringify(entry.item),
      prevQuantity: entry.item.quantity,
      newQuantity: 0,
    });
  }

  return plan;
}

export interface ApplySummary {
  added: number;
  updated: number;
  confirmed: number;
  removed: number;
  rejected: number;
}

export function summarizePlan(plan: ScanApplyPlan): ApplySummary {
  const count = (a: ScanItem['action']) => plan.scanItems.filter((s) => s.action === a).length;
  return {
    added: count('added'),
    updated: count('updated'),
    confirmed: count('unchanged'),
    removed: count('marked_gone'),
    rejected: count('rejected'),
  };
}
