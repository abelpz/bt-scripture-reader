# Scripture Reader (standalone)

Offline-first Bible reader built with [Expo](https://expo.dev) (SDK 54) and [Expo Router](https://docs.expo.dev/router/introduction/). Application code was migrated from [`bt-toolkit`](https://github.com/bt-toolkit/bt-toolkit) `apps/mobile/scripture-reader` into this repo so Metro and native tooling run in a plain npm layout (sibling to the monorepo).

## Prerequisites

- This repo expects a **sibling clone** of bt-toolkit at `../bt-toolkit` (same parent folder as this project). Local packages are wired with `file:` dependencies and an `overrides` entry for `@bt-toolkit/door43-core` required by `@bt-toolkit/door43-parsers`.
- In bt-toolkit, ensure these packages have a **`dist/`** build output. Metro uses `exports` to `dist`, not TypeScript `src`, because those sources import `./foo.js` paths that Metro will not remap from `.ts`. Build them however you normally do in Nx, for example the compile/build targets for `door43-bp`, `door43-core`, `door43-parsers`, and `usfm-processor`.
- Direct dependencies **`usfm-js`** and **`tslib`** are declared so Metro can resolve them when bundling compiled toolkit code from `../bt-toolkit`; they are not always hoisted into this app tree from `file:` links alone.

## Get Started

```bash
npm install
npm run android   # or ios / web
```

Scripts use `expo-no-api-cache.cjs`, which sets `EXPO_NO_CACHE=1` so Expo CLI startup does not hang on some Node 22 `fetch` / cache behavior.

```bash
npm run type-check
npm run db:generate   # Drizzle (SQLite)
```

## Bundled Bibles

App producers can bundle one or more local Bible ZIP/USFM files so a fresh install starts with scripture already available. Copy `builder/bundled-bibles.example.json` to `builder/bundled-bibles.json`, point each entry at a local `.zip`, `.usfm`, or `.sfm`, then run:

```bash
npm run bundle:bibles
```

The script copies files into `assets/bundled-bibles/` and regenerates `src/generated/bundledBibles.ts` with static Metro asset references. `npm run build:android:apk` runs this preparation automatically before prebuild/build; use `-- --skip-bundle-bibles` to bypass it.

## Producer Dashboard

Run the local APK producer dashboard:

```bash
npm run producer
```

It writes `builder/app-config.json` and `builder/bundled-bibles.json`, applies app icons/name/package settings, prepares bundled Bible assets, runs Android APK builds, and exposes the finished APK as a browser download. The desktop wrapper reuses this same backend and adds native file pickers.

Run the desktop producer wrapper with native file pickers:

```bash
npm run producer:desktop
```

The Bible source flow mirrors the app itself: choose local Bible files or search Door43 by language and resource, then bundle the selected Bible into the produced APK.

The dashboard also supports reusable build recipes, so an app producer can save a complete setup and load it later.

Android icon builds use `assets/adaptive-icon.png` as the adaptive foreground with `android.adaptiveIcon.backgroundColor` in `app.json`. The producer also generates `assets/android-icon.png`, a solid-background fallback icon for Android surfaces that do not compose adaptive icons.

Run the same build checks from the terminal:

```bash
npm run producer:preflight
```

## Native Builds

Generate or sync native project files without deleting them:

```bash
npm run prebuild:android
npm run prebuild:ios
```

When changing native assets such as the app icon, splash icon, display name, package id, or bundled native config, reset the generated native project so Expo regenerates those resources from `app.json`:

```bash
npm run prebuild:android:clean
npm run prebuild:ios:clean
```

Build the Android release APK:

```bash
npm run build:android:apk
```

For a from-scratch Android rebuild, including regenerated launcher icons and a Gradle clean:

```bash
npm run build:android:apk:clean
```

The APK output is `android/app/build/outputs/apk/release/app-release.apk`. The local release build uses the generated debug keystore until a production signing keystore is configured.

## Project Layout

- `app/` - Expo Router adapters. The visible tab surface is Bible + Settings; the reader route is hidden behind Bible.
- `src/ui/` - reusable visual primitives and theme tokens.
- `src/screens/` - presentational screen views with props, no data fetching.
- `src/features/` - React hooks/controllers for state, context, and platform ports.
- `src/domain/` - framework-independent shaping, filtering, and navigation data helpers.
- `src/services/`, `src/import/`, `src/export/`, `src/db/` - non-React data, import/export, Door43, and SQLite logic.

## Learn More

- [Expo documentation](https://docs.expo.dev/)
