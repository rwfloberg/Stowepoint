/**
 * Ordered schema migrations, tracked with PRAGMA user_version.
 * NEVER edit a shipped migration — append a new one.
 */
import type { SqlDriver } from './sqlDriver';

const SYNC_COLUMNS = `
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  dirty INTEGER NOT NULL DEFAULT 1,
  owner_id TEXT`;

export const MIGRATIONS: string[] = [
  // 1 — initial schema
  `
  CREATE TABLE locations (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('boat','rv','cabin','home','storage','other')),
    cover_photo_uri TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    ${SYNC_COLUMNS}
  );

  CREATE TABLE zones (
    id TEXT PRIMARY KEY NOT NULL,
    location_id TEXT NOT NULL REFERENCES locations(id),
    name TEXT NOT NULL,
    default_mode TEXT NOT NULL DEFAULT 'general' CHECK (default_mode IN ('food','tools','parts','general')),
    sort_order INTEGER NOT NULL DEFAULT 0,
    last_scan_id TEXT,
    last_scanned_at TEXT,
    ${SYNC_COLUMNS}
  );

  CREATE TABLE items (
    id TEXT PRIMARY KEY NOT NULL,
    zone_id TEXT NOT NULL REFERENCES zones(id),
    location_id TEXT NOT NULL,
    name TEXT NOT NULL,
    name_norm TEXT NOT NULL,
    brand TEXT,
    category TEXT NOT NULL DEFAULT 'other',
    quantity REAL NOT NULL DEFAULT 1,
    unit TEXT NOT NULL DEFAULT 'each',
    size_text TEXT,
    fill_level TEXT,
    expiry_date TEXT,
    part_number TEXT,
    notes TEXT,
    photo_uri TEXT,
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','scan')),
    confidence REAL,
    last_seen_at TEXT,
    last_seen_scan_id TEXT,
    ${SYNC_COLUMNS}
  );

  CREATE TABLE scans (
    id TEXT PRIMARY KEY NOT NULL,
    zone_id TEXT NOT NULL REFERENCES zones(id),
    mode TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('queued','uploading','review','applied','failed','discarded','undone')),
    photo_uri TEXT,
    photo_width INTEGER,
    photo_height INTEGER,
    model TEXT,
    error_code TEXT,
    error_message TEXT,
    result_json TEXT,
    input_tokens INTEGER,
    output_tokens INTEGER,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at TEXT,
    applied_at TEXT,
    ${SYNC_COLUMNS}
  );

  CREATE TABLE scan_items (
    id TEXT PRIMARY KEY NOT NULL,
    scan_id TEXT NOT NULL REFERENCES scans(id),
    item_id TEXT,
    raw_json TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('added','updated','unchanged','marked_gone','rejected')),
    prev_json TEXT,
    prev_quantity REAL,
    new_quantity REAL,
    ${SYNC_COLUMNS}
  );

  CREATE TABLE shopping_list_items (
    id TEXT PRIMARY KEY NOT NULL,
    text TEXT NOT NULL,
    text_norm TEXT NOT NULL,
    target_location_id TEXT,
    checked INTEGER NOT NULL DEFAULT 0,
    matched_item_id TEXT,
    ${SYNC_COLUMNS}
  );

  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );

  CREATE INDEX idx_zones_location ON zones(location_id) WHERE deleted_at IS NULL;
  CREATE INDEX idx_items_zone ON items(zone_id) WHERE deleted_at IS NULL;
  CREATE INDEX idx_items_loc_name ON items(location_id, name_norm) WHERE deleted_at IS NULL;
  CREATE INDEX idx_items_part ON items(part_number) WHERE part_number IS NOT NULL;
  CREATE INDEX idx_items_expiry ON items(expiry_date) WHERE expiry_date IS NOT NULL;
  CREATE INDEX idx_items_dirty ON items(dirty) WHERE dirty = 1;
  CREATE INDEX idx_scans_zone ON scans(zone_id, created_at);
  CREATE INDEX idx_scans_status ON scans(status);
  CREATE INDEX idx_scan_items_scan ON scan_items(scan_id);
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export async function migrate(db: SqlDriver): Promise<number> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < MIGRATIONS.length; v++) {
    await db.transaction(async () => {
      await db.exec(MIGRATIONS[v]!);
      await db.exec(`PRAGMA user_version = ${v + 1}`);
    });
  }
  return MIGRATIONS.length;
}
