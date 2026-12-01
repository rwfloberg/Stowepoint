import type { FillLevel, ItemCategory, ItemUnit, ScanMode } from '../contract/scan';

export type { FillLevel, ItemCategory, ItemUnit, ScanMode };

export const LOCATION_KINDS = ['boat', 'rv', 'cabin', 'home', 'storage', 'other'] as const;
export type LocationKind = (typeof LOCATION_KINDS)[number];

/** Columns every synced table carries (see ADR 0004). */
export interface SyncColumns {
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  dirty: boolean;
  ownerId: string | null;
}

export interface Location extends SyncColumns {
  id: string;
  name: string;
  kind: LocationKind;
  coverPhotoUri: string | null;
  sortOrder: number;
}

export interface LocationSummary extends Location {
  zoneCount: number;
  itemCount: number;
  lastScannedAt: string | null;
}

export interface Zone extends SyncColumns {
  id: string;
  locationId: string;
  name: string;
  defaultMode: ScanMode;
  sortOrder: number;
  lastScanId: string | null;
  lastScannedAt: string | null;
}

export interface ZoneSummary extends Zone {
  itemCount: number;
}

export type ItemSource = 'manual' | 'scan';

export interface Item extends SyncColumns {
  id: string;
  zoneId: string;
  locationId: string;
  name: string;
  nameNorm: string;
  brand: string | null;
  category: ItemCategory;
  quantity: number;
  unit: ItemUnit;
  sizeText: string | null;
  fillLevel: FillLevel | null;
  expiryDate: string | null;
  partNumber: string | null;
  notes: string | null;
  photoUri: string | null;
  source: ItemSource;
  confidence: number | null;
  lastSeenAt: string | null;
  lastSeenScanId: string | null;
}

/** An item joined with where it lives — used by search, shopping and export. */
export interface ItemWithPlace extends Item {
  locationName: string;
  locationKind: LocationKind;
  zoneName: string;
}

/** Fields a user can set when creating or editing an item. */
export interface ItemInput {
  zoneId: string;
  name: string;
  brand?: string | null;
  category?: ItemCategory;
  quantity?: number;
  unit?: ItemUnit;
  sizeText?: string | null;
  fillLevel?: FillLevel | null;
  expiryDate?: string | null;
  partNumber?: string | null;
  notes?: string | null;
  source?: ItemSource;
  confidence?: number | null;
}

export const SCAN_STATUSES = ['queued', 'uploading', 'review', 'applied', 'failed', 'discarded', 'undone'] as const;
export type ScanStatus = (typeof SCAN_STATUSES)[number];

export interface Scan extends SyncColumns {
  id: string;
  zoneId: string;
  mode: ScanMode;
  status: ScanStatus;
  photoUri: string | null;
  photoWidth: number | null;
  photoHeight: number | null;
  model: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  /** JSON of the ScanResponse while in review; kept afterwards for audit. */
  resultJson: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  attempts: number;
  nextAttemptAt: string | null;
  appliedAt: string | null;
}

export type ScanItemAction = 'added' | 'updated' | 'unchanged' | 'marked_gone' | 'rejected';

export interface ScanItem {
  id: string;
  scanId: string;
  itemId: string | null;
  rawJson: string;
  action: ScanItemAction;
  /** Full Item snapshot before the scan touched it (null for 'added'/'rejected'). */
  prevJson: string | null;
  prevQuantity: number | null;
  newQuantity: number | null;
  createdAt: string;
}

export interface ShoppingListItem extends SyncColumns {
  id: string;
  text: string;
  textNorm: string;
  targetLocationId: string | null;
  checked: boolean;
  matchedItemId: string | null;
}
