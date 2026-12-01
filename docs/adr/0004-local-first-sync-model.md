# ADR 0004: Local-first data, sync-ready schema

**Status:** accepted (2026-12-01, founder chose solo v1 and sharing in v1.1)

## Decision

All inventory lives in on-device SQLite. Every table carries:

- `id`: a UUID generated on the device.
- `created_at` / `updated_at`: ISO-8601 UTC timestamps.
- `deleted_at`: soft delete, so deletions can sync.
- `dirty`: set on every write.
- `owner_id`: null until accounts exist.

## v1.1 sync rule

- The client pushes rows where `dirty = 1`.
- On conflict, the higher `updated_at` wins, row by row.
- A soft delete wins over an edit only if it is newer.
- Shared places are scoped by a `location_members` table with Postgres row-level security.
