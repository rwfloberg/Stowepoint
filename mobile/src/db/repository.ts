/**
 * Repository: the only module that knows SQL. Maps snake_case rows to domain
 * types, soft-deletes, stamps sync columns, and executes scan apply/undo plans
 * atomically.
 */
import type { ScanApplyPlan } from '../domain/applyScan';
import { normalizeName, normalizeTokens } from '../domain/normalize';
import type {
  Item,
  ItemInput,
  ItemWithPlace,
  Location,
  LocationKind,
  LocationSummary,
  Scan,
  ScanItem,
  ScanMode,
  ScanStatus,
  ShoppingListItem,
  Zone,
  ZoneSummary,
} from '../domain/types';
import type { SqlDriver, SqlValue } from './sqlDriver';

type Row = Record<string, SqlValue>;

// ---------------------------------------------------------------------------
// Column maps (domain key -> column). Order matters only for readability.
// ---------------------------------------------------------------------------

const SYNC = { createdAt: 'created_at', updatedAt: 'updated_at', deletedAt: 'deleted_at', dirty: 'dirty', ownerId: 'owner_id' } as const;

const LOCATION_COLS = { id: 'id', name: 'name', kind: 'kind', coverPhotoUri: 'cover_photo_uri', sortOrder: 'sort_order', ...SYNC } as const;
const ZONE_COLS = {
  id: 'id',
  locationId: 'location_id',
  name: 'name',
  defaultMode: 'default_mode',
  sortOrder: 'sort_order',
  lastScanId: 'last_scan_id',
  lastScannedAt: 'last_scanned_at',
  ...SYNC,
} as const;
const ITEM_COLS = {
  id: 'id',
  zoneId: 'zone_id',
  locationId: 'location_id',
  name: 'name',
  nameNorm: 'name_norm',
  brand: 'brand',
  category: 'category',
  quantity: 'quantity',
  unit: 'unit',
  sizeText: 'size_text',
  fillLevel: 'fill_level',
  expiryDate: 'expiry_date',
  partNumber: 'part_number',
  notes: 'notes',
  photoUri: 'photo_uri',
  source: 'source',
  confidence: 'confidence',
  lastSeenAt: 'last_seen_at',
  lastSeenScanId: 'last_seen_scan_id',
  ...SYNC,
} as const;
const SCAN_COLS = {
  id: 'id',
  zoneId: 'zone_id',
  mode: 'mode',
  status: 'status',
  photoUri: 'photo_uri',
  photoWidth: 'photo_width',
  photoHeight: 'photo_height',
  model: 'model',
  errorCode: 'error_code',
  errorMessage: 'error_message',
  resultJson: 'result_json',
  inputTokens: 'input_tokens',
  outputTokens: 'output_tokens',
  attempts: 'attempts',
  nextAttemptAt: 'next_attempt_at',
  appliedAt: 'applied_at',
  ...SYNC,
} as const;
const SCAN_ITEM_COLS = {
  id: 'id',
  scanId: 'scan_id',
  itemId: 'item_id',
  rawJson: 'raw_json',
  action: 'action',
  prevJson: 'prev_json',
  prevQuantity: 'prev_quantity',
  newQuantity: 'new_quantity',
  createdAt: 'created_at',
} as const;
const SHOPPING_COLS = {
  id: 'id',
  text: 'text',
  textNorm: 'text_norm',
  targetLocationId: 'target_location_id',
  checked: 'checked',
  matchedItemId: 'matched_item_id',
  ...SYNC,
} as const;

type ColMap = Record<string, string>;
const BOOL_KEYS = new Set(['dirty', 'checked']);

function fromRow<T>(row: Row, cols: ColMap): T {
  const out: Record<string, unknown> = {};
  for (const [key, col] of Object.entries(cols)) {
    const v = row[col];
    out[key] = BOOL_KEYS.has(key) ? v === 1 : (v ?? null);
  }
  return out as T;
}

function toValues(obj: object, cols: ColMap): SqlValue[] {
  const rec = obj as Record<string, unknown>;
  return Object.keys(cols).map((key) => {
    const v = rec[key];
    if (typeof v === 'boolean') return v ? 1 : 0;
    return (v ?? null) as SqlValue;
  });
}

function upsertSql(table: string, cols: ColMap): string {
  const names = Object.values(cols);
  const updates = names.filter((n) => n !== 'id').map((n) => `${n} = excluded.${n}`);
  return `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})
          ON CONFLICT(id) DO UPDATE SET ${updates.join(', ')}`;
}

function likeEscape(s: string): string {
  return s.replace(/[\\%_]/g, (m) => `\\${m}`);
}

export interface RepositoryDeps {
  driver: SqlDriver;
  now?: () => string;
  newId: () => string;
}

export interface InventoryStats {
  locations: number;
  zones: number;
  items: number;
  scansApplied: number;
}

export class Repository {
  readonly db: SqlDriver;
  private readonly nowFn: () => string;
  readonly newId: () => string;

  constructor(deps: RepositoryDeps) {
    this.db = deps.driver;
    this.nowFn = deps.now ?? (() => new Date().toISOString());
    this.newId = deps.newId;
  }

  now(): string {
    return this.nowFn();
  }

  private syncNew() {
    const now = this.now();
    return { createdAt: now, updatedAt: now, deletedAt: null, dirty: true, ownerId: null };
  }

  // -------------------------------------------------------------------------
  // Locations
  // -------------------------------------------------------------------------

  async listLocationSummaries(): Promise<LocationSummary[]> {
    const rows = await this.db.all<Row>(
      `SELECT l.*,
         (SELECT COUNT(*) FROM zones z WHERE z.location_id = l.id AND z.deleted_at IS NULL) AS zone_count,
         (SELECT COUNT(*) FROM items i WHERE i.location_id = l.id AND i.deleted_at IS NULL) AS item_count,
         (SELECT MAX(z.last_scanned_at) FROM zones z WHERE z.location_id = l.id AND z.deleted_at IS NULL) AS max_scanned
       FROM locations l WHERE l.deleted_at IS NULL ORDER BY l.sort_order, l.created_at`,
    );
    return rows.map((r) => ({
      ...fromRow<Location>(r, LOCATION_COLS),
      zoneCount: Number(r.zone_count ?? 0),
      itemCount: Number(r.item_count ?? 0),
      lastScannedAt: (r.max_scanned as string | null) ?? null,
    }));
  }

  async getLocation(id: string): Promise<Location | null> {
    const row = await this.db.first<Row>('SELECT * FROM locations WHERE id = ? AND deleted_at IS NULL', [id]);
    return row ? fromRow<Location>(row, LOCATION_COLS) : null;
  }

  async createLocation(input: { name: string; kind: LocationKind }): Promise<Location> {
    const count = await this.db.first<{ n: number }>('SELECT COUNT(*) AS n FROM locations');
    const loc: Location = {
      id: this.newId(),
      name: input.name.trim(),
      kind: input.kind,
      coverPhotoUri: null,
      sortOrder: count?.n ?? 0,
      ...this.syncNew(),
    };
    await this.db.run(upsertSql('locations', LOCATION_COLS), toValues(loc, LOCATION_COLS));
    return loc;
  }

  async updateLocation(id: string, patch: { name?: string; kind?: LocationKind }): Promise<void> {
    const loc = await this.getLocation(id);
    if (!loc) return;
    const next: Location = { ...loc, ...patch, name: (patch.name ?? loc.name).trim(), updatedAt: this.now(), dirty: true };
    await this.db.run(upsertSql('locations', LOCATION_COLS), toValues(next, LOCATION_COLS));
  }

  async deleteLocation(id: string): Promise<void> {
    const now = this.now();
    await this.db.transaction(async () => {
      await this.db.run('UPDATE items SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE location_id = ? AND deleted_at IS NULL', [now, now, id]);
      await this.db.run('UPDATE zones SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE location_id = ? AND deleted_at IS NULL', [now, now, id]);
      await this.db.run('UPDATE locations SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?', [now, now, id]);
    });
  }

  // -------------------------------------------------------------------------
  // Zones
  // -------------------------------------------------------------------------

  async listZoneSummaries(locationId: string): Promise<ZoneSummary[]> {
    const rows = await this.db.all<Row>(
      `SELECT z.*, (SELECT COUNT(*) FROM items i WHERE i.zone_id = z.id AND i.deleted_at IS NULL) AS item_count
       FROM zones z WHERE z.location_id = ? AND z.deleted_at IS NULL ORDER BY z.sort_order, z.created_at`,
      [locationId],
    );
    return rows.map((r) => ({ ...fromRow<Zone>(r, ZONE_COLS), itemCount: Number(r.item_count ?? 0) }));
  }

  async getZone(id: string): Promise<Zone | null> {
    const row = await this.db.first<Row>('SELECT * FROM zones WHERE id = ? AND deleted_at IS NULL', [id]);
    return row ? fromRow<Zone>(row, ZONE_COLS) : null;
  }

  async createZone(input: { locationId: string; name: string; defaultMode: ScanMode }): Promise<Zone> {
    const count = await this.db.first<{ n: number }>('SELECT COUNT(*) AS n FROM zones WHERE location_id = ?', [input.locationId]);
    const zone: Zone = {
      id: this.newId(),
      locationId: input.locationId,
      name: input.name.trim(),
      defaultMode: input.defaultMode,
      sortOrder: count?.n ?? 0,
      lastScanId: null,
      lastScannedAt: null,
      ...this.syncNew(),
    };
    await this.db.run(upsertSql('zones', ZONE_COLS), toValues(zone, ZONE_COLS));
    return zone;
  }

  async updateZone(id: string, patch: { name?: string; defaultMode?: ScanMode }): Promise<void> {
    const zone = await this.getZone(id);
    if (!zone) return;
    const next: Zone = { ...zone, ...patch, name: (patch.name ?? zone.name).trim(), updatedAt: this.now(), dirty: true };
    await this.db.run(upsertSql('zones', ZONE_COLS), toValues(next, ZONE_COLS));
  }

  async deleteZone(id: string): Promise<void> {
    const now = this.now();
    await this.db.transaction(async () => {
      await this.db.run('UPDATE items SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE zone_id = ? AND deleted_at IS NULL', [now, now, id]);
      await this.db.run('UPDATE zones SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?', [now, now, id]);
    });
  }

  // -------------------------------------------------------------------------
  // Items
  // -------------------------------------------------------------------------

  async listItems(zoneId: string): Promise<Item[]> {
    const rows = await this.db.all<Row>('SELECT * FROM items WHERE zone_id = ? AND deleted_at IS NULL ORDER BY category, name_norm', [zoneId]);
    return rows.map((r) => fromRow<Item>(r, ITEM_COLS));
  }

  async getItem(id: string): Promise<Item | null> {
    const row = await this.db.first<Row>('SELECT * FROM items WHERE id = ? AND deleted_at IS NULL', [id]);
    return row ? fromRow<Item>(row, ITEM_COLS) : null;
  }

  async saveItem(item: Item): Promise<void> {
    await this.db.run(upsertSql('items', ITEM_COLS), toValues(item, ITEM_COLS));
  }

  async createItem(input: ItemInput): Promise<Item> {
    const zone = await this.getZone(input.zoneId);
    if (!zone) throw new Error(`Zone ${input.zoneId} not found`);
    const name = input.name.trim();
    const item: Item = {
      id: this.newId(),
      zoneId: zone.id,
      locationId: zone.locationId,
      name,
      nameNorm: normalizeName(name),
      brand: input.brand?.trim() || null,
      category: input.category ?? 'other',
      quantity: input.quantity ?? 1,
      unit: input.unit ?? 'each',
      sizeText: input.sizeText?.trim() || null,
      fillLevel: input.fillLevel ?? null,
      expiryDate: input.expiryDate || null,
      partNumber: input.partNumber?.trim() || null,
      notes: input.notes?.trim() || null,
      photoUri: null,
      source: input.source ?? 'manual',
      confidence: input.confidence ?? null,
      lastSeenAt: this.now(),
      lastSeenScanId: null,
      ...this.syncNew(),
    };
    await this.saveItem(item);
    return item;
  }

  async updateItem(id: string, patch: Partial<ItemInput>): Promise<Item | null> {
    const item = await this.getItem(id);
    if (!item) return null;
    let zoneId = item.zoneId;
    let locationId = item.locationId;
    if (patch.zoneId && patch.zoneId !== item.zoneId) {
      const zone = await this.getZone(patch.zoneId);
      if (zone) {
        zoneId = zone.id;
        locationId = zone.locationId;
      }
    }
    const name = (patch.name ?? item.name).trim();
    const next: Item = {
      ...item,
      ...stripUndefined(patch),
      zoneId,
      locationId,
      name,
      nameNorm: normalizeName(name),
      updatedAt: this.now(),
      dirty: true,
    };
    await this.saveItem(next);
    return next;
  }

  async setQuantity(id: string, quantity: number): Promise<void> {
    await this.db.run('UPDATE items SET quantity = ?, updated_at = ?, dirty = 1 WHERE id = ?', [Math.max(0, quantity), this.now(), id]);
  }

  /** Soft-deletes and returns the pre-delete snapshot (for undo). */
  async deleteItem(id: string): Promise<Item | null> {
    const item = await this.getItem(id);
    if (!item) return null;
    const now = this.now();
    await this.db.run('UPDATE items SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?', [now, now, id]);
    return item;
  }

  /** Writes a snapshot back (undo). Bumps sync metadata so the restore syncs. */
  async restoreItem(snapshot: Item): Promise<void> {
    await this.saveItem({ ...snapshot, updatedAt: this.now(), dirty: true });
  }

  async searchItems(query: string, opts: { locationId?: string; limit?: number } = {}): Promise<ItemWithPlace[]> {
    const tokens = normalizeTokens(query);
    if (tokens.length === 0) return [];
    const haystack = `(i.name_norm || ' ' || LOWER(COALESCE(i.brand, '')) || ' ' || LOWER(COALESCE(i.part_number, '')) || ' ' || LOWER(COALESCE(i.notes, '')) || ' ' || i.category)`;
    const where = tokens.map(() => `${haystack} LIKE ? ESCAPE '\\'`);
    const params: SqlValue[] = tokens.map((t) => `%${likeEscape(t)}%`);
    if (opts.locationId) {
      where.push('i.location_id = ?');
      params.push(opts.locationId);
    }
    params.push(opts.limit ?? 200);
    return this.queryItemsWithPlace(`AND ${where.join(' AND ')}`, params, 'ORDER BY i.name_norm LIMIT ?');
  }

  async listItemsWithPlace(locationId?: string): Promise<ItemWithPlace[]> {
    return locationId
      ? this.queryItemsWithPlace('AND i.location_id = ?', [locationId], 'ORDER BY l.sort_order, z.sort_order, i.name_norm')
      : this.queryItemsWithPlace('', [], 'ORDER BY l.sort_order, z.sort_order, i.name_norm');
  }

  private async queryItemsWithPlace(extraWhere: string, params: SqlValue[], tail: string): Promise<ItemWithPlace[]> {
    const rows = await this.db.all<Row>(
      `SELECT i.*, l.name AS location_name, l.kind AS location_kind, z.name AS zone_name
       FROM items i
       JOIN zones z ON z.id = i.zone_id AND z.deleted_at IS NULL
       JOIN locations l ON l.id = i.location_id AND l.deleted_at IS NULL
       WHERE i.deleted_at IS NULL ${extraWhere} ${tail}`,
      params,
    );
    return rows.map((r) => ({
      ...fromRow<Item>(r, ITEM_COLS),
      locationName: String(r.location_name),
      locationKind: r.location_kind as LocationKind,
      zoneName: String(r.zone_name),
    }));
  }

  // -------------------------------------------------------------------------
  // Scans
  // -------------------------------------------------------------------------

  async createScan(input: { zoneId: string; mode: ScanMode; photoUri: string | null; photoWidth: number | null; photoHeight: number | null; id?: string }): Promise<Scan> {
    const scan: Scan = {
      id: input.id ?? this.newId(),
      zoneId: input.zoneId,
      mode: input.mode,
      status: 'queued',
      photoUri: input.photoUri,
      photoWidth: input.photoWidth,
      photoHeight: input.photoHeight,
      model: null,
      errorCode: null,
      errorMessage: null,
      resultJson: null,
      inputTokens: null,
      outputTokens: null,
      attempts: 0,
      nextAttemptAt: null,
      appliedAt: null,
      ...this.syncNew(),
    };
    await this.db.run(upsertSql('scans', SCAN_COLS), toValues(scan, SCAN_COLS));
    return scan;
  }

  async getScan(id: string): Promise<Scan | null> {
    const row = await this.db.first<Row>('SELECT * FROM scans WHERE id = ?', [id]);
    return row ? fromRow<Scan>(row, SCAN_COLS) : null;
  }

  async updateScan(id: string, patch: Partial<Omit<Scan, 'id'>>): Promise<Scan | null> {
    const scan = await this.getScan(id);
    if (!scan) return null;
    const next: Scan = { ...scan, ...stripUndefined(patch), updatedAt: this.now(), dirty: true };
    await this.db.run(upsertSql('scans', SCAN_COLS), toValues(next, SCAN_COLS));
    return next;
  }

  async listScans(statuses: ScanStatus[]): Promise<(Scan & { zoneName: string; locationName: string })[]> {
    if (statuses.length === 0) return [];
    const rows = await this.db.all<Row>(
      `SELECT s.*, z.name AS zone_name, l.name AS location_name FROM scans s
       JOIN zones z ON z.id = s.zone_id JOIN locations l ON l.id = z.location_id
       WHERE s.deleted_at IS NULL AND s.status IN (${statuses.map(() => '?').join(',')})
       ORDER BY s.created_at DESC`,
      statuses,
    );
    return rows.map((r) => ({ ...fromRow<Scan>(r, SCAN_COLS), zoneName: String(r.zone_name), locationName: String(r.location_name) }));
  }

  async listDueScans(): Promise<Scan[]> {
    const rows = await this.db.all<Row>(
      `SELECT * FROM scans WHERE status = 'queued' AND deleted_at IS NULL
       AND (next_attempt_at IS NULL OR next_attempt_at <= ?) ORDER BY created_at`,
      [this.now()],
    );
    return rows.map((r) => fromRow<Scan>(r, SCAN_COLS));
  }

  async latestAppliedScan(zoneId: string): Promise<Scan | null> {
    const row = await this.db.first<Row>(
      `SELECT * FROM scans WHERE zone_id = ? AND status = 'applied' ORDER BY applied_at DESC LIMIT 1`,
      [zoneId],
    );
    return row ? fromRow<Scan>(row, SCAN_COLS) : null;
  }

  async listScanItems(scanId: string): Promise<ScanItem[]> {
    const rows = await this.db.all<Row>('SELECT * FROM scan_items WHERE scan_id = ? ORDER BY created_at, rowid', [scanId]);
    return rows.map((r) => fromRow<ScanItem>(r, SCAN_ITEM_COLS));
  }

  /** Executes a reviewed scan atomically. */
  async applyScan(scanId: string, zoneId: string, plan: ScanApplyPlan): Promise<void> {
    const now = this.now();
    await this.db.transaction(async () => {
      for (const item of plan.creates) await this.saveItem(item);
      for (const { after } of plan.updates) await this.saveItem(after);
      for (const item of plan.removes) {
        await this.db.run('UPDATE items SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?', [now, now, item.id]);
      }
      const cols: string[] = [...Object.values(SCAN_ITEM_COLS), 'updated_at', 'dirty'];
      for (const si of plan.scanItems) {
        await this.db.run(
          `INSERT INTO scan_items (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          [...toValues(si, SCAN_ITEM_COLS), now, 1],
        );
      }
      await this.db.run('UPDATE zones SET last_scan_id = ?, last_scanned_at = ?, updated_at = ?, dirty = 1 WHERE id = ?', [scanId, now, now, zoneId]);
      await this.db.run(`UPDATE scans SET status = 'applied', applied_at = ?, updated_at = ?, dirty = 1 WHERE id = ?`, [now, now, scanId]);
    });
  }

  /** Reverts an applied scan exactly, using the snapshots recorded in scan_items. */
  async undoScan(scanId: string): Promise<boolean> {
    const scan = await this.getScan(scanId);
    if (!scan || scan.status !== 'applied') return false;
    const items = await this.listScanItems(scanId);
    const now = this.now();
    await this.db.transaction(async () => {
      for (const si of items) {
        if (si.action === 'added' && si.itemId) {
          await this.db.run('UPDATE items SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?', [now, now, si.itemId]);
        } else if ((si.action === 'updated' || si.action === 'unchanged' || si.action === 'marked_gone') && si.prevJson) {
          await this.restoreItem(JSON.parse(si.prevJson) as Item);
        }
      }
      await this.db.run(`UPDATE scans SET status = 'undone', updated_at = ?, dirty = 1 WHERE id = ?`, [now, scanId]);
      const prev = await this.latestAppliedScan(scan.zoneId);
      await this.db.run('UPDATE zones SET last_scan_id = ?, last_scanned_at = ?, updated_at = ?, dirty = 1 WHERE id = ?', [
        prev?.id ?? null,
        prev?.appliedAt ?? null,
        now,
        scan.zoneId,
      ]);
    });
    return true;
  }

  // -------------------------------------------------------------------------
  // Shopping list
  // -------------------------------------------------------------------------

  async listShopping(): Promise<ShoppingListItem[]> {
    const rows = await this.db.all<Row>('SELECT * FROM shopping_list_items WHERE deleted_at IS NULL ORDER BY checked, created_at');
    return rows.map((r) => fromRow<ShoppingListItem>(r, SHOPPING_COLS));
  }

  async addShopping(text: string, targetLocationId: string | null): Promise<ShoppingListItem> {
    const row: ShoppingListItem = {
      id: this.newId(),
      text: text.trim(),
      textNorm: normalizeName(text),
      targetLocationId,
      checked: false,
      matchedItemId: null,
      ...this.syncNew(),
    };
    await this.db.run(upsertSql('shopping_list_items', SHOPPING_COLS), toValues(row, SHOPPING_COLS));
    return row;
  }

  async setShoppingChecked(id: string, checked: boolean): Promise<void> {
    await this.db.run('UPDATE shopping_list_items SET checked = ?, updated_at = ?, dirty = 1 WHERE id = ?', [checked ? 1 : 0, this.now(), id]);
  }

  async deleteShopping(id: string): Promise<void> {
    const now = this.now();
    await this.db.run('UPDATE shopping_list_items SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?', [now, now, id]);
  }

  async clearShopping(): Promise<void> {
    const now = this.now();
    await this.db.run('UPDATE shopping_list_items SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE deleted_at IS NULL', [now, now]);
  }

  // -------------------------------------------------------------------------
  // Settings & housekeeping
  // -------------------------------------------------------------------------

  async getSetting<T>(key: string, fallback: T): Promise<T> {
    const row = await this.db.first<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
    if (!row) return fallback;
    try {
      return JSON.parse(row.value) as T;
    } catch {
      return fallback;
    }
  }

  async setSetting(key: string, value: unknown): Promise<void> {
    await this.db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, JSON.stringify(value)]);
  }

  async stats(): Promise<InventoryStats> {
    const row = await this.db.first<Row>(
      `SELECT
        (SELECT COUNT(*) FROM locations WHERE deleted_at IS NULL) AS locations,
        (SELECT COUNT(*) FROM zones WHERE deleted_at IS NULL) AS zones,
        (SELECT COUNT(*) FROM items WHERE deleted_at IS NULL) AS items,
        (SELECT COUNT(*) FROM scans WHERE status = 'applied') AS scans_applied`,
    );
    return {
      locations: Number(row?.locations ?? 0),
      zones: Number(row?.zones ?? 0),
      items: Number(row?.items ?? 0),
      scansApplied: Number(row?.scans_applied ?? 0),
    };
  }

  /** Hard-deletes everything (Settings → Delete all data). Keeps nothing. */
  async wipeAll(): Promise<void> {
    await this.db.transaction(async () => {
      for (const t of ['scan_items', 'scans', 'items', 'zones', 'locations', 'shopping_list_items', 'settings']) {
        await this.db.run(`DELETE FROM ${t}`);
      }
    });
  }
}

function stripUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}
