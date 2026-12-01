# ADR 0003: One SQL repository on every platform

**Status:** accepted (2026-12-01; replaces the plan's separate web MemoryRepository)

## Decision

A single `Repository` class runs over a four-method `SqlDriver` interface:

- `expoDriver.ts`: expo-sqlite on iOS, Android and web (WebAssembly).
- `__tests__/helpers/nodeDriver.ts`: `node:sqlite` for unit tests.

On web, expo-sqlite needs `SharedArrayBuffer`. The Metro dev server and `scripts/serve-web.mjs` set the COOP/COEP headers that enable it.

## Consequences

- There's no second implementation to drift. Tests run the exact SQL the phone runs.
- Web is a demo and screenshot target only. It is not a shipping platform.
