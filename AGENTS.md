# AGENTS.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Prerequisites and local setup

- This app depends on a **sibling clone** of `bt-toolkit` at `../bt-toolkit`.
- The following local `file:` dependencies are expected to resolve from that sibling repo:
  - `@bt-toolkit/door43-bp`
  - `@bt-toolkit/door43-core`
  - `@bt-toolkit/door43-parsers`
  - `@bt-toolkit/usfm-processor`
- Ensure those toolkit packages are built so their `dist/` output exists. Metro is configured to consume compiled output.
- `metro.config.js` is intentionally configured for symlinked sibling packages (`watchFolders`, `unstable_enableSymlinks`, `extraNodeModules`, and a direct resolver override for `@bt-toolkit/door43-bp`). Keep this in mind when debugging module resolution issues.

## Common commands

Run from repo root:

- Install dependencies:
  - `npm install`
- Start Expo dev server:
  - `npm run start`
- Run on platforms:
  - `npm run android`
  - `npm run ios`
  - `npm run web`
- Lint:
  - `npm run lint`
- Type-check:
  - `npm run type-check`
- Generate Drizzle artifacts:
  - `npm run db:generate`
- Build Android release:
  - `npm run build:android:release`

Testing status:

- There is currently **no test script** in `package.json` and no test framework config committed.
- Single-test execution is therefore not available until a test runner is introduced.

## Architecture overview

### App shell and routing

- Routing is Expo Router-based under `app/`.
- `app/_layout.tsx` initializes global providers (Safe Area, gesture handler, navigation theme), hydrates persistent stores, and initializes SQLite (`getRawDb()`).
- `app/index.tsx` is a startup redirector: it calls `resolveBibleStart()` and routes either to Bible screen or directly into the reader route.
- `app/(tabs)/_layout.tsx` defines the tab shell. The visible tabs are Bible and Settings; the read stack is hidden (`href: null`) and entered programmatically.

### Feature-controller pattern (UI orchestration)

- Route files are thin wrappers that wire platform concerns (navigation, alerts, haptics) to controller hooks.
- Controller hooks under `src/features/*` orchestrate data and behavior:
  - `useBibleController`: import flow + Door43 catalog language/resource selection + startup refresh behavior.
  - `useReaderController`: chapter loading/parsing, scroll-driven immersion mode, chapter navigation, and last-read persistence.
  - `useSettingsController`: reader/UI preferences, backup import/export, and custom UI translation pack actions.
- Screen views under `src/screens/*` are mostly presentational and consume controller output.

### Data layers and boundaries

- `src/domain/*`: pure shaping/filtering logic (catalog search matching, scripture paragraph grouping, etc.).
- `src/services/*`: side-effectful application services:
  - Library queries/mutations (`LibraryService`) over Drizzle/SQLite.
  - Startup target resolution (`BibleStartupService`) using last-read + most recent translation fallback.
  - Door43 catalog/network operations (`Door43CatalogService`, `CatalogLanguageService`).
  - Last-read persistence (`LastReadService`) and UI translation pack persistence (`UiTranslationService`).
- `src/store/*`: lightweight Zustand stores for settings, UI translations, reader chrome, and a `useLibraryRefresh` tick used to force refetches after import/update operations.

### Import/export and persistence flow

- DB schema and initialization:
  - `src/db/schema.ts` defines `languages`, `translations`, `books`, `import_records`.
  - `src/db/database.ts` opens Expo SQLite, applies init SQL/pragma, and exposes Drizzle DB singletons.
- Import pipeline:
  - Entry: `dispatchFileImport()` in `src/import/ImportDispatcher.ts`.
  - Tries ZIP or single USFM digest (`digestZipArchive` / `digestSingleUsfm`), then persists via `importTranslatedBooks()`.
  - Records import lifecycle status in `import_records`.
  - Door43 imports can override manifest language code via `door43CatalogContext` to match user-selected catalog language.
- Merge/update flow:
  - `mergeSingleUsfmFileIntoTranslation()` inserts/replaces one book in an existing translation and increments `translations.bookContentRevision`.
- Export pipeline:
  - `src/export/ExportService.ts` builds importable ZIP archives (manifest + USFM files) for single translation export/share, Android SAF save, or export-all.

### Navigation contract

- Path construction is centralized in `src/navigation/paths.ts` (`readPath`, `biblePath`, `settingsPath`).
- Reader navigation behavior is abstracted through `ReaderRouterPort` (`src/navigation/routerPorts.ts`) so controller logic is decoupled from Expo Router primitives.

## Important implementation notes

- TypeScript path alias `@/* -> src/*` is used throughout (`tsconfig.json`).
- Expo startup scripts intentionally route through `expo-no-api-cache.cjs`; use npm scripts rather than raw Expo commands when reproducing startup behavior.
- App backup/import behavior is local-first and SQLite-backed; when changing import or merge code, verify consistency across:
  1. `translations` metadata,
  2. `books` records,
  3. last-read validity fallback (`resolveBibleStart`).
