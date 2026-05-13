# Scripture Reader (standalone)

Offline-first Bible reader built with [Expo](https://expo.dev) (SDK 54) and [Expo Router](https://docs.expo.dev/router/introduction/). Application code was migrated from [`bt-toolkit`](https://github.com/bt-toolkit/bt-toolkit) `apps/mobile/scripture-reader` into this repo so Metro and native tooling run in a plain npm layout (sibling to the monorepo).

## Prerequisites

- This repo expects a **sibling clone** of bt-toolkit at `../bt-toolkit` (same parent folder as this project). Local packages are wired with `file:` dependencies and an `overrides` entry for `@bt-toolkit/door43-core` required by `@bt-toolkit/door43-parsers`.

## Get started

```bash
npm install
npm run android   # or ios / web
```

Scripts use `expo-no-api-cache.cjs`, which sets `EXPO_NO_CACHE=1` so Expo CLI startup does not hang on some Node 22 `fetch` / cache behavior.

```bash
npm run type-check
npm run db:generate   # Drizzle (SQLite)
```

## Project layout

- `app/` — Expo Router routes (library, catalog, read, more)
- `src/` — SQLite (Drizzle), import/export, Door43 catalog, components

## Learn more

- [Expo documentation](https://docs.expo.dev/)
