# ADR 0002: Expo / React Native instead of native SwiftUI

**Status:** accepted (2026-12-01, founder decision)

## Context

The app is iOS-first and the founder has no Apple Developer account yet. Development happens partly in Linux cloud sessions, where Xcode isn't available.

## Decision

Use Expo SDK 58 with TypeScript and expo-router.

- The founder tests on a real iPhone through **Expo Go** for free.
- App Store builds go through **EAS** in the cloud, so no Mac is required.
- v1 uses only modules that Expo Go supports.

## Consequences

- Type checking, unit tests and web screenshots run anywhere, including CI.
- Android costs little later.
- Native-only features (App Attest, StoreKit through RevenueCat, widgets) need an EAS dev build. That's planned for M3.
