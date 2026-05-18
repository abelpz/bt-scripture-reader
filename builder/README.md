# App Producer Workspace

This folder is for local, producer-specific inputs used before creating an APK.

## Bundled Bibles

Copy `bundled-bibles.example.json` to `bundled-bibles.json`, then point each entry at a local Bible `.zip`, `.usfm`, or `.sfm` file.

```bash
npm run bundle:bibles
npm run build:android:apk
```

`build:android:apk` runs `bundle:bibles` automatically. The generated Bible assets are ignored by Git on purpose so local producer builds do not accidentally commit large or licensed scripture files.

The producer dashboard supports the same source choices as the Bible app:

- local Bible files (`.zip`, `.usfm`, `.sfm`)
- Door43 catalog language/resource search, which downloads the selected ZIP into `builder/door43-cache/` and adds it to `bundled-bibles.json`

## Recipes

The producer dashboard can save the current app config and bundled Bible list as a reusable build recipe under `builder/recipes/`. Recipe JSON files are ignored by Git because they can contain local file paths, customer names, and source Bible choices.

## Android Icons

Use `androidIconBackgroundColor` in `app-config.json` when the Android adaptive foreground PNG has transparency. The build scripts keep `app.json` pointed at `assets/adaptive-icon.png` as `android.adaptiveIcon.foregroundImage`, set the adaptive background color, and generate `assets/android-icon.png` as a solid-background fallback icon.

## Future Producer App

Run the local producer dashboard:

```bash
npm run producer
```

Run the desktop producer wrapper:

```bash
npm run producer:desktop
```

It wraps the same config files and build scripts from a browser UI. The Electron wrapper starts that backend locally, adds native file pickers for app icons and bundled Bible files, and can save the finished APK through a native save dialog.

The dashboard can:

- choose bundled Bible files and write `builder/bundled-bibles.json`
- copy/replace app icon assets, then run `npm run prebuild:android:clean`
- run preflight checks for Android SDK, Java, native project files, icon inputs, Bible sources, and APK output
- run `npm run build:android:apk:clean`
- offer `android/app/build/outputs/apk/release/app-release.apk` as the downloadable artifact

The same checks are available from the terminal:

```bash
npm run producer:preflight
```

Keeping this flow scriptable first makes the desktop UI a safer wrapper instead of a second build system.
