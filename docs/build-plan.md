# Stowpoint v1 build plan

*Planned by Claude Fable 5.2, built by Claude Opus 5.5, 2026-12-01. This is a living document; record changes in `docs/adr/`.*

## Founder decisions

| Decision | Choice |
|---|---|
| Name | **Stowpoint**, set in one place: `mobile/src/config/brand.json` |
| Stack | Expo SDK 58 / React Native 0.88 / TypeScript, iOS first, App Store builds via EAS |
| Photo AI | Our own backend proxy calls Claude vision. Default model: **Claude Opus 5.5**, set by the `SCAN_MODEL` env var |
| Look | "Regatta": deep navy `#0B1F3A`, signal orange `#FF5A1F`, white cards, bold italic condensed caps |
| Sharing | Solo, local-first v1. The data model is sync-ready; crew sharing lands in v1.1 |
| Boat categories | The big three are **Fridge, Spare parts and Tools**. They're the default zones for a new boat, and every place shows Fridge / Spares / Tools tiles |

## Deviations from the original plan (made during the build)

- **One storage implementation.** We use a single `SqlRepository` over a 4-method `SqlDriver` interface instead of a separate web `MemoryRepository`. The drivers are expo-sqlite on iOS and web (web needs COOP/COEP headers, which the dev server and preview server set) and `node:sqlite` in tests. One implementation means no drift between platforms. See [ADR 0003](adr/0003-single-sql-repository.md).
- **Routes live in `mobile/src/app/`**, following Expo's current convention. Everything else is in `mobile/src/`.
- **Brand values live in `brand.json`**, not `brand.ts`. Expo's config loader runs in plain Node and can't import TypeScript modules.
- **The backend tests use vitest**, which handles ESM, TypeScript and Deno-style `.ts` imports with no config. The mobile app uses `jest-expo`.
- **Supabase anonymous auth is designed but not wired in M1.** The handler takes an injected `authenticate()`. The local dev server uses a device-id header, and the Supabase entry verifies the user's JWT. See [ADR 0001](adr/0001-supabase-backend.md).
- **Scan results are stored on the `scans` row** (`result_json`), so the review screen survives an app restart. `scan_items.prev_json` holds a full snapshot, so "Undo scan" restores the exact prior state.

---

## 1. Architecture

### Mobile layers

```
routes (src/app) → hooks → domain (pure TS) → repository → SqlDriver
                         ↘ ScanClient (Mock | Remote) → backend /v1/scan
```

### Backend: Supabase

- Postgres plus row-level security fits v1.1 sharing.
- Anonymous auth can later be linked to Sign in with Apple, keeping the same user id.
- Scan metering is an atomic Postgres function.
- Edge Functions run on Deno. All logic lives in runtime-agnostic `_shared/` code that is tested under Node; the Deno entry is a thin wrapper.

### Abuse and cost controls

- Burst limit of 5 scans per minute per user.
- Global daily scan cap.
- Kill switch (`SCANS_ENABLED`).
- Free tier of 10 lifetime scans.
- App Attest arrives with the EAS build (M3).

## 2. Repo layout

```
/
├─ README.md  package.json (root scripts)  .editorconfig  .nvmrc
├─ .github/workflows/ci.yml
├─ scripts/        sync-contract.mjs, check-secrets.mjs, screenshots.mjs, serve-web.mjs
├─ docs/           market-research.md, build-plan.md, adr/, privacy/, prompts/, screenshots/
├─ mobile/         Expo app (src/app routes, src/{config,theme,components,domain,db,scan,contract,state})
└─ backend/        dev-server.ts, supabase/{config.toml, migrations/, functions/{_shared,scan}}
```

`backend/supabase/functions/_shared/contract.ts` is the **source of truth** for the API contract. `npm run sync:contract` copies it to `mobile/src/contract/scan.ts`, and `npm run check` fails if the two have drifted.

## 3. Data model

Migrations are an ordered list of SQL strings in `mobile/src/db/migrations.ts`, tracked with `PRAGMA user_version`. IDs are UUIDv4 strings generated on the device, and timestamps are ISO-8601 UTC strings.

Every table has these sync columns: `created_at`, `updated_at`, `deleted_at` (soft delete), `dirty`, `owner_id`.

| Table | What it holds |
|---|---|
| `locations` | Name, kind (boat, RV, cabin, home, storage, other) |
| `zones` | Belongs to a location. Default scan mode, `last_scan_id`, `last_scanned_at` |
| `items` | Belongs to a zone (`location_id` denormalized). Name and normalized name, brand, category, quantity, unit, size, fill level, expiry, part number, notes, source, confidence, last seen |
| `scans` | Mode, status (queued → uploading → review → applied / failed / discarded), photo, model, `result_json`, token counts |
| `scan_items` | Per-row record of what an applied scan did: added / updated / unchanged / marked_gone / rejected, plus a `prev_json` snapshot for undo |
| `shopping_list_items` | The persisted "Do I have it?" list |
| `settings` | Key/value: onboarding, AI consent, quota snapshot |

Search uses `LIKE` on the normalized name, brand, part number and notes. FTS5 waits until a user has more than about 10k items.

## 4. Screens (expo-router)

| Route | Purpose |
|---|---|
| `onboarding/index` | Pitch, plus "Load demo boat" or "Start fresh" |
| `onboarding/ai-consent` | App Store guideline 5.1.2(i) consent naming Anthropic; declining keeps manual entry |
| `(tabs)/index` | Home: location cards with counts and staleness |
| `(tabs)/search` | Global search |
| `(tabs)/shop` | "Do I have it?" mode |
| `(tabs)/settings` | Quota, export, privacy, delete all |
| `location/new`, `location/[locationId]` | Create a location; list its zones and add zones |
| `zone/[zoneId]` | Items, steppers, scan this zone, undo the last scan |
| `item/new`, `item/[itemId]` | Manual add; edit, or delete with undo |
| `scan/capture`, `scan/processing`, `scan/review/[scanId]`, `scan/queue` | The scan flow |
| `paywall`, `legal/privacy` | Paywall placeholder; in-app privacy policy |

**Diff rule:** an item the scan didn't see is kept and flagged as **not seen**. It is never silently deleted. A "Remove all not seen" button covers a full restock.

## 5. AI scan pipeline

**Image prep:** resize to 1568 px on the long edge, JPEG quality 0.8. The re-encode strips EXIF and GPS data.

**Request and response contract** (`POST /v1/scan`):

```
request  { client_scan_id, mode, context{location_kind, zone_name},
           image{media_type, data_base64, width, height}, locale, app_version }
200      { scan_id, model, items[], scene{summary, image_quality, warnings[]},
           quota{used, limit, resets_at}, usage{input_tokens, output_tokens} }
error    { error{ code, message, retryable, retry_after_s? } }
```

| HTTP status | Error code |
|---|---|
| 400 / 413 | `invalid_image` / `image_too_large` |
| 401 | `unauthorized` |
| 402 | `quota_exceeded` |
| 422 | `no_items` / `refused` / `unparseable` (the scan is not charged) |
| 429 | `rate_limited` |
| 502 / 503 | `upstream_error` / `scans_disabled` |

**Model call:**

- `client.messages.parse` with `zodOutputFormat(ScanResult)` and `effort: SCAN_EFFORT` (default `low`).
- Opus 5.5 rejects `temperature` and disabled thinking, so neither is sent.
- Refusals map to `refused`.

**Modes:** food, tools, parts and general change only the short instruction in the user turn, so the system prompt stays stable. The prompt and its changelog are in `docs/prompts/`.

**Offline queue:** a capture is always saved locally first. A drainer processes one scan at a time, sends the scan id as an idempotency key, and backs off exponentially. Nothing reaches the inventory without review.

## 6. Design system: Regatta

| Token | Light | Dark |
|---|---|---|
| bg | `#F4F6FA` | `#06142A` |
| surface | `#FFFFFF` | `#102A4C` |
| navy | `#0B1F3A` | `#0B1F3A` |
| accent | `#FF5A1F` | `#FF6A33` |
| text | `#0B1F3A` | `#F2F5FA` |
| textMuted | `#5B6B82` | `#9FB0C8` |
| border | `#E1E6EE` | `#1D3A61` |

**Type:**

- Display: Barlow Condensed ExtraBold Italic, uppercase.
- UI: Inter at 400, 500 and 600 weights.

**Scales:**

- Spacing: 4, 8, 12, 16, 20, 24, 32, 48.
- Radii: 8, 14, 20, 999.

**Racing stripe:** a skewed double bar (6 px orange, 2 px white). It is the signature element, so use it sparingly.

**Components:**

- StripeHeader
- LocationCard
- ItemRow
- ScanButton
- QuantityStepper
- ConfidenceBadge
- ModeChips
- DiffSection
- UndoSnackbar
- EmptyState
- QuotaMeter

**Haptics:**

- Selection feedback on stepper ticks.
- Impact on the shutter.
- Success when a scan is saved.
- Warning when the quota runs out.

## 7. Milestones

### M1 (built now): local-first app with the full scan flow

Acceptance criteria:

1. `npm run check` passes: typecheck, lint, tests and the contract drift check.
2. The web build renders every route, seeded with demo data, in light and dark mode.
3. AI consent is required before the first scan; manual add and search still work without it.
4. The mock scan works end to end: pick → process → review (New / Changed / Not seen) → save.
5. "Undo scan" restores the exact prior state, and deleting an item can be undone from the snackbar.
6. Search covers name, brand and part number across all locations.
7. Shopping mode marks "ketchup" as found on the boat, and an absent item as not found.
8. Settings shows the scan quota and exports valid CSV and JSON.
9. The product name appears in exactly one file (`brand.json`).
10. The backend dev server serves `/v1/scan`. Without an API key it returns fixtures through the real validation, metering and error paths, and every error code has a test. With a key, a real scan works with no code change.
11. No secrets in `mobile/` or the exported bundle (checked in CI).

### M2

- Supabase project live with anonymous auth.
- Sign in with Apple linking.
- Sync engine (last-write-wins per row).
- Crew sharing.
- Real privacy policy and App Privacy label.
- **Model accuracy and cost bake-off** to settle `SCAN_MODEL`.

### M3

- EAS dev build.
- RevenueCat subscriptions and scan packs.
- Expiry and low-stock notifications.
- Barcode fallback.
- App Attest.
- TestFlight.

## 8. Verification (Linux container, no Xcode)

- **Unit tests:** normalize, diff, shoppingMatch, undo, migrations, the queue state machine and the image-prep maths. Repository tests run on `node:sqlite`.
- **Backend:** handler tests use a fake recognizer to cover fixtures, refusals, null parses and upstream errors. The recognizer's request shape is checked with a mocked SDK client.
- **Screenshots:** `expo export --platform web`, served by a static server with COOP/COEP headers. Playwright captures a 390×844 viewport in light and dark mode and saves to `docs/screenshots/`.
- **Device-only checks:** camera, haptics, real-device SQLite, safe areas and fonts. These are on the README's manual checklist.

## 9. Top risks

| Risk | Mitigation |
|---|---|
| Opus 5.5 scan cost (about 4–7¢, estimated) exceeds the price model | Tokens are logged per scan; `SCAN_MODEL`/`SCAN_EFFORT` are env vars; run the M2 bake-off |
| Weak recognition on dense fridges | Mandatory review, confidence badges, "not seen" never auto-deletes, per-mode instructions |
| Expo Go support for SDK 58 | Use only Expo Go-safe modules; RevenueCat waits until M3 |
| The Deno entry is untested until the first deploy | Logic lives in `_shared/`; the entry is under 40 lines; the first M2 task is a deploy smoke test |
| Anonymous-auth abuse | Rate limits, a daily cap, a kill switch; App Attest in M3 |
| App Review rejects for undisclosed AI data sharing | Consent screen before any upload; privacy label; in-app policy |
| SnapFind's "patent pending" | Get counsel to check its scope before public launch |
