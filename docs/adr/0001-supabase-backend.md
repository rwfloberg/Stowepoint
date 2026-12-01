# ADR 0001: Supabase for the scan backend

**Status:** accepted (2026-12-01)

## Context

Photos must be recognized by a cloud vision model without putting the API key in the app. We also need per-user metering, rate limits and, from v1.1, accounts with crew sharing and sync.

## Decision

Use **Supabase**:

- **Edge Function** `scan`, running on Deno.
- **Postgres** for metering, through the `reserve_scan()` function.
- **Anonymous auth** in M2, which can later be linked to Sign in with Apple while keeping the same user id.

All handler logic lives in runtime-agnostic `_shared/` code. It is tested under Node and served locally by `dev-server.ts`. The Deno entry is about 40 lines.

## Consequences

- One vendor covers auth, database, functions and row-level security, so sharing in v1.1 doesn't need a second backend.
- The Deno runtime is only exercised at deploy time. Keep the entry thin, and make a deploy smoke test the first task of M2.
- **M1 auth** is a per-install device id accepted by the dev server only. In production the gateway checks the JWT (`verify_jwt = true`) and the function resolves the user.

**Alternative considered:** a Cloudflare Worker with D1 or KV. It's cheaper at idle, but auth, sync and sharing would all have to be rebuilt.
