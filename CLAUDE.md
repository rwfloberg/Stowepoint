# Stowpoint: notes for AI-assisted development

AI inventory app for boats, RVs and cabins. Expo/React Native app in `mobile/`, scan API in `backend/` (a Supabase Edge Function, plus a Node dev server). Start with README.md and docs/build-plan.md.

## Rules

- **Run `npm run check` from the repo root before calling anything done.** It runs the contract drift check, the secret scan, and typecheck, lint and tests for both packages.
- **The API contract** lives in `backend/supabase/functions/_shared/contract.ts`, and only there. After editing it, run `npm run sync:contract`. Never edit `mobile/src/contract/scan.ts` by hand.
- **The product name** lives only in `mobile/src/config/brand.json`. A test fails if any source file spells it out. Use `APP_NAME` and `BRAND`.
- **No secrets in `mobile/`.** The Anthropic key exists only on the backend; the app sends photos to our server.
- **The repository is the only SQL layer** (`mobile/src/db/repository.ts`). Screens call `useQuery` / `useMutate` from `src/state/DataProvider.tsx`.
- **Pure logic belongs in `mobile/src/domain/`**, with tests in `mobile/__tests__/`. Repository tests run real SQL on `node:sqlite`.
- **Schema changes** mean appending a migration to `MIGRATIONS` in `mobile/src/db/migrations.ts`. Never edit a migration that has shipped. Every table keeps the sync columns (`created_at`, `updated_at`, `deleted_at`, `dirty`, `owner_id`).
- **Scans never change inventory without a user review**, and "not seen" items are kept by default.
- **Expo:** install packages with `npx expo install` (it picks SDK-compatible versions). Use only Expo Go-compatible modules until the M3 dev build. Routes go in `mobile/src/app/`.
- **Claude API** (backend): use the default model from config (`SCAN_MODEL`, default `claude-opus-5-5`) and structured outputs through `betaZodOutputFormat`. Don't send `temperature` or a thinking config. Effort is set by `SCAN_EFFORT`.
- **UI:** use the Regatta tokens in `mobile/src/theme/` and the components in `mobile/src/components/`. No hard-coded colors in screens. Check both light and dark mode with `npm run screenshots`.

## Layout

See the "Repository layout" section of README.md. Decisions are recorded in `docs/adr/`.
