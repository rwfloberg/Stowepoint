# Stowpoint

**Know what's aboard before you shop.** Stowpoint is an AI inventory app for boats, RVs and cabins: the places you're not in every day. Snap a photo of the fridge, a spares bin or a tool locker, and AI lists every item (brand, count, part numbers). At the store, check your list against what's already aboard.

<p align="center">
  <img src="docs/screenshots/light-03-home.png" width="200" alt="Home" />
  <img src="docs/screenshots/light-04-place.png" width="200" alt="A boat with Fridge, Spares and Tools" />
  <img src="docs/screenshots/light-08-review.png" width="200" alt="Reviewing an AI scan" />
  <img src="docs/screenshots/light-12-shop.png" width="200" alt="Shopping mode" />
</p>

**Status: M1, a working local-first app.**

- The whole scan flow works with a built-in demo recognizer.
- The real Claude-vision backend runs locally and is ready to deploy to Supabase.
- Not on the App Store yet. See the [launch checklist](#before-launch).

## Try it on your iPhone (free, no Apple Developer account)

You need a computer (Mac or Windows) with [Node.js 22+](https://nodejs.org) and the free **Expo Go** app on your iPhone.

1. Get the code:

   ```bash
   git clone https://github.com/rwfloberg/Stowepoint.git
   ```

   ```bash
   cd Stowepoint/mobile
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the development server:

   ```bash
   npx expo start
   ```

4. Open the iPhone **Camera**, point it at the QR code in the terminal, and tap the banner. It opens in Expo Go.
   - If your phone and computer aren't on the same Wi-Fi, run `npx expo start --tunnel` instead.
5. Tap **Explore with demo data** to load a boat, an RV and a cabin. Then go to **Scan → Sample** to see a full AI scan, using the demo recognizer.

To photograph your own fridge, allow camera access when asked. In demo mode every scan returns sample items. For real recognition, see the next section.

### Real AI scans (Claude vision)

The app never holds the API key. It talks to our backend, which calls Claude.

1. Install the backend's dependencies:

   ```bash
   cd backend
   ```

   ```bash
   npm install
   ```

2. Create your local env file:

   ```bash
   cp .env.example .env.local
   ```

3. Put your Anthropic API key in `ANTHROPIC_API_KEY` in `.env.local`.
4. Start the backend:

   ```bash
   npm run dev
   ```

   It prints the LAN URL to use from your phone.

5. Create `mobile/.env` with these two lines:

   ```
   EXPO_PUBLIC_SCAN_MODE=remote
   EXPO_PUBLIC_SCAN_ENDPOINT=http://<your-computer-ip>:8787/v1/scan
   ```

6. Restart the app:

   ```bash
   npx expo start
   ```

**What to expect:**

- Every scan logs its token count and estimated cost.
- The default model is **Claude Opus 5.5**, at an estimated 4–7¢ per busy-fridge scan.
- `SCAN_MODEL` and `SCAN_EFFORT` are the cost levers. See [ADR 0005](docs/adr/0005-scan-model.md).

## What's in M1

- **Places → zones → items.** A boat starts with the three that matter: **Fridge, Spare parts, Tools**. Each place shows Fridge / Spares / Tools tiles.
- **AI scan flow:**
  - Camera, library or sample photo.
  - The photo is resized and stripped of metadata on the phone.
  - It's sent to the backend; if you're offline, it waits in a queue and goes later.
  - You **review and correct** the results before anything is saved: New / Changed / Not seen / Confirmed, with confidence badges and editable names and quantities.
  - Saving is atomic, and **Undo scan** restores the zone exactly.
- **Search** across every place by name, brand or part number.
- **Shopping mode** ("Do I have it?"): paste a list and see what's already aboard, and where.
- **Edit with undo**, quantity steppers, expiry and "running low" badges.
- **Free export** to CSV and JSON. **Delete all data.**
- **App Store guideline 5.1.2(i)**: an AI consent screen before any photo leaves the phone. Declining keeps manual entry working.
- **Regatta design system**: navy and signal orange, italic condensed display type, racing stripes, light and dark modes.

## Repository layout

```
mobile/            Expo SDK 58 app (TypeScript)
  src/app/         screens (expo-router file routes)
  src/components/  Regatta UI kit
  src/domain/      pure logic: normalize, diff, applyScan, shoppingMatch, export
  src/db/          SQLite schema/migrations, repository, demo seed
  src/scan/        image prep, offline queue, mock + remote scan clients
  src/config/      brand.json (the app name lives here only), env, pricing
backend/           scan API
  supabase/functions/_shared/   handler, Claude recognizer, prompt, metering (runtime-agnostic)
  supabase/functions/scan/      Supabase Edge Function entry (Deno)
  supabase/migrations/          Postgres metering schema
  dev-server.ts                 local Node server (same handler)
docs/              market research, sizing, build plan, ADRs, privacy, screenshots
scripts/           contract sync, secret scan, asset + screenshot generation
```

The API contract (`backend/.../_shared/contract.ts`) is the source of truth. `npm run sync:contract` copies it into the app, and CI fails if the two drift apart.

## Commands (from the repo root)

| Command | What it does |
|---|---|
| `npm run setup` | Install mobile and backend dependencies |
| `npm run check` | Everything CI runs: contract drift, secret scan, typecheck, lint and tests for both packages |
| `npm run screenshots` | Export the web build and capture every screen (light and dark) into `docs/screenshots/` (needs Playwright) |
| `npm run assets` | Regenerate the icon, splash and sample photo from `scripts/generate-assets.mjs` (needs Playwright) |
| `npm --prefix mobile start` | Run the app (Expo) |
| `npm --prefix backend run dev` | Run the scan server locally |

## Documentation

- [Market research](docs/market-research.md): competitors (SnapFind is the closest) and the gap we target.
- [Market sizing and validation plan](docs/market-sizing.md): TAM/SAM/SOM, revenue scenarios, and cheap tests to run before paying Apple $99.
- [Build plan](docs/build-plan.md): architecture, data model, screens, milestones.
- [Decision records](docs/adr/).
- [Privacy policy](docs/privacy/privacy-policy.md) and [App Privacy label answers](docs/privacy/app-privacy-label.md).
- [Testing on iPhone](docs/testing-on-iphone.md): the manual checklist for what can't be tested in CI.
- [Scan prompt and changelog](docs/prompts/scan-system-prompt.md).

## Before launch

- [ ] Run the validation experiments in [market-sizing.md](docs/market-sizing.md) §4. Start with the free hands-on SnapFind test.
- [ ] **Model bake-off:** run 20+ real photos through Opus 5.5, Sonnet 5.5 and Haiku 5.5. Set `SCAN_MODEL` and the pricing caps from the results.
- [ ] Choose a real bundle id in `mobile/src/config/brand.json`; it can't change after release. Set a real privacy contact email.
- [ ] USPTO search and domain for "Stowpoint".
- [ ] Supabase project: run the migration, deploy the function, enable anonymous sign-ins (M2).
- [ ] Apple Developer Program ($99/yr), then `eas build` and TestFlight.
- [ ] Subscriptions through StoreKit or RevenueCat (M3). The paywall is a placeholder today.
- [ ] Have a lawyer review the privacy policy before publishing it.
