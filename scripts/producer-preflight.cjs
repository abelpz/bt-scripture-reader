#!/usr/bin/env node
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const appJsonPath = path.join(projectRoot, 'app.json');
const appConfigPath = path.join(projectRoot, 'builder', 'app-config.json');
const bundledBiblesPath = path.join(projectRoot, 'builder', 'bundled-bibles.json');
const androidDir = path.join(projectRoot, 'android');
const apkPath = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');

const supportedBibleExtensions = new Set(['.zip', '.usfm', '.sfm']);
const iconKeys = [
  'iosLight',
  'iosDark',
  'iosTinted',
  'androidAdaptiveForeground',
  'androidMonochrome',
  'splash',
  'splashBackground',
];
const iconLabels = {
  iosLight: 'iOS light icon',
  iosDark: 'iOS dark icon',
  iosTinted: 'iOS tinted icon',
  androidAdaptiveForeground: 'Android adaptive foreground',
  androidMonochrome: 'Android monochrome icon',
  splash: 'Splash icon',
  splashBackground: 'Startup background',
};

function readJson(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
}

function resolveProducerPath(value) {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  return path.isAbsolute(raw) ? raw : path.resolve(projectRoot, raw);
}

function defaultAndroidSdkPath() {
  if (process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT) {
    return process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  }

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    return path.join(localAppData, 'Android', 'Sdk');
  }

  return path.join(os.homedir(), 'Android', 'Sdk');
}

function packageNameIsValid(value) {
  return /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(String(value ?? '').trim());
}

function hexColorIsValid(value) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value ?? '').trim());
}

function resolveAppAssetPath(value) {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  return path.resolve(projectRoot, raw.replace(/^\.\//, ''));
}

function checkAppAsset(out, id, label, value) {
  const assetPath = resolveAppAssetPath(value);
  if (!assetPath) {
    out.error(id, label, 'Path is missing.');
    return;
  }
  if (!fs.existsSync(assetPath)) {
    out.error(id, label, `File does not exist: ${value}`, { assetPath });
    return;
  }
  out.ok(id, label, value, { assetPath });
}

function pngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const signature = '89504e470d0a1a0a';
  if (buf.length < 24 || buf.subarray(0, 8).toString('hex') !== signature) {
    return null;
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function commandResult(command, args) {
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    encoding: 'utf8',
    shell: false,
  });

  if (result.error) {
    return { ok: false, message: result.error.message };
  }

  return {
    ok: result.status === 0,
    status: result.status,
    message: `${result.stdout || ''}${result.stderr || ''}`.trim(),
  };
}

function createCollector() {
  const checks = [];
  return {
    checks,
    ok(id, label, message, details) {
      checks.push({ id, label, status: 'ok', message, details });
    },
    warning(id, label, message, details) {
      checks.push({ id, label, status: 'warning', message, details });
    },
    error(id, label, message, details) {
      checks.push({ id, label, status: 'error', message, details });
    },
  };
}

function checkAppJson(out) {
  try {
    const appJson = readJson(appJsonPath);
    const expo = appJson?.expo;
    if (!expo) {
      out.error('app-json', 'Expo config', 'app.json is missing an expo config object.');
      return;
    }

    const packageId = expo.android?.package;
    const bundleId = expo.ios?.bundleIdentifier;
    if (!expo.name) {
      out.error('app-name', 'App name', 'app.json expo.name is missing.');
    } else {
      out.ok('app-name', 'App name', expo.name);
    }

    if (!packageNameIsValid(packageId)) {
      out.error('android-package', 'Android package', 'app.json expo.android.package is missing or invalid.');
    } else {
      out.ok('android-package', 'Android package', packageId);
    }

    if (!packageNameIsValid(bundleId)) {
      out.warning('ios-bundle', 'iOS bundle id', 'app.json expo.ios.bundleIdentifier is missing or invalid.');
    } else {
      out.ok('ios-bundle', 'iOS bundle id', bundleId);
    }

    const androidIcon = expo.android?.icon;
    const adaptiveIcon = expo.android?.adaptiveIcon ?? {};
    checkAppAsset(out, 'android-icon', 'Android legacy icon', androidIcon);
    checkAppAsset(out, 'android-adaptive-foreground', 'Android adaptive foreground', adaptiveIcon.foregroundImage);

    if (!adaptiveIcon.backgroundColor && !adaptiveIcon.backgroundImage) {
      out.error(
        'android-adaptive-background',
        'Android adaptive background',
        'Set android.adaptiveIcon.backgroundColor or backgroundImage because the foreground asset is transparent.',
      );
    } else if (adaptiveIcon.backgroundColor && !hexColorIsValid(adaptiveIcon.backgroundColor)) {
      out.error('android-adaptive-background', 'Android adaptive background', 'backgroundColor must be a 6-digit hex color.');
    } else if (adaptiveIcon.backgroundColor) {
      out.ok('android-adaptive-background', 'Android adaptive background', adaptiveIcon.backgroundColor);
    } else {
      checkAppAsset(out, 'android-adaptive-background', 'Android adaptive background', adaptiveIcon.backgroundImage);
    }
  } catch (error) {
    out.error('app-json', 'Expo config', error instanceof Error ? error.message : String(error));
  }
}

function checkAppProducerConfig(out) {
  const config = readJson(appConfigPath, null);
  if (!config) {
    out.ok('producer-app-config', 'Producer app config', 'No local app-config.json. Current app.json/assets will be used.');
    return;
  }

  if (config.name && String(config.name).trim()) {
    out.ok('producer-app-name', 'Configured app name', String(config.name).trim());
  }

  if (config.androidPackage) {
    if (packageNameIsValid(config.androidPackage)) {
      out.ok('producer-android-package', 'Configured Android package', config.androidPackage);
    } else {
      out.error('producer-android-package', 'Configured Android package', 'Invalid Android package id.');
    }
  }

  if (config.iosBundleIdentifier) {
    if (packageNameIsValid(config.iosBundleIdentifier)) {
      out.ok('producer-ios-bundle', 'Configured iOS bundle id', config.iosBundleIdentifier);
    } else {
      out.warning('producer-ios-bundle', 'Configured iOS bundle id', 'Invalid iOS bundle id.');
    }
  }

  if (config.androidIconBackgroundColor) {
    if (hexColorIsValid(config.androidIconBackgroundColor)) {
      out.ok('producer-android-icon-background', 'Configured Android icon background', config.androidIconBackgroundColor);
    } else {
      out.error('producer-android-icon-background', 'Configured Android icon background', 'Use a 6-digit hex color such as #121212.');
    }
  }

  for (const key of iconKeys) {
    const label = iconLabels[key] || `Icon ${key}`;
    const sourcePath = resolveProducerPath(config.icons?.[key]);
    if (!sourcePath) continue;
    if (!fs.existsSync(sourcePath)) {
      out.error(`icon-${key}`, label, `File does not exist: ${sourcePath}`);
      continue;
    }
    if (path.extname(sourcePath).toLowerCase() !== '.png') {
      out.error(`icon-${key}`, label, 'Expo app images must be PNG files.', { sourcePath });
      continue;
    }

    const dims = pngDimensions(sourcePath);
    if (!dims) {
      out.error(`icon-${key}`, label, 'File is not a valid PNG.', { sourcePath });
      continue;
    }

    const tooSmall = key === 'splash' ? dims.width < 512 || dims.height < 512 : dims.width < 1024 || dims.height < 1024;
    if (tooSmall) {
      out.warning(`icon-${key}`, label, `PNG is ${dims.width}x${dims.height}; larger source art is recommended.`, {
        sourcePath,
        dimensions: dims,
      });
    } else {
      out.ok(`icon-${key}`, label, `PNG ${dims.width}x${dims.height}`, { sourcePath, dimensions: dims });
    }
  }
}

function checkBundledBibles(out) {
  const config = readJson(bundledBiblesPath, null);
  if (!config) {
    out.ok('bundled-bibles-config', 'Bundled Bibles config', 'No local bundled-bibles.json. Build will include no producer-selected Bible.');
    return;
  }
  if (!Array.isArray(config.bibles)) {
    out.error('bundled-bibles-config', 'Bundled Bibles config', 'bundled-bibles.json must contain a bibles array.');
    return;
  }
  if (config.bibles.length === 0) {
    out.warning('bundled-bibles-empty', 'Bundled Bibles', 'No Bibles selected. The produced app will start with the load-Bible screen.');
    return;
  }

  const seen = new Set();
  for (let index = 0; index < config.bibles.length; index += 1) {
    const item = config.bibles[index];
    const label = `Bundled Bible ${index + 1}`;
    const id = String(item?.id ?? '').trim();
    const sourcePath = resolveProducerPath(item?.source);
    if (!id) {
      out.error(`bible-${index}-id`, label, 'Missing id.');
    } else if (seen.has(id)) {
      out.error(`bible-${index}-id`, label, `Duplicate id: ${id}`);
    } else {
      seen.add(id);
    }

    if (!sourcePath) {
      out.error(`bible-${index}-source`, label, 'Missing source path.');
      continue;
    }
    if (!fs.existsSync(sourcePath)) {
      out.error(`bible-${index}-source`, label, `Source file does not exist: ${sourcePath}`);
      continue;
    }

    const extension = path.extname(sourcePath).toLowerCase();
    if (!supportedBibleExtensions.has(extension)) {
      out.error(`bible-${index}-source`, label, 'Source must be .zip, .usfm, or .sfm.', { sourcePath });
      continue;
    }

    const stat = fs.statSync(sourcePath);
    if (stat.size <= 0) {
      out.error(`bible-${index}-source`, label, 'Source file is empty.', { sourcePath });
      continue;
    }

    out.ok(`bible-${index}-source`, label, `${id || path.basename(sourcePath)} (${(stat.size / 1024 / 1024).toFixed(1)} MB)`, {
      sourcePath,
      sizeBytes: stat.size,
    });
  }
}

function checkAndroidTooling(out) {
  out.ok('node', 'Node.js', process.version);

  const java = commandResult('java', ['-version']);
  if (java.ok) {
    out.ok('java', 'Java', java.message.split(/\r?\n/)[0] || 'java available');
  } else {
    out.error('java', 'Java', 'Java is not available on PATH.', java);
  }

  const sdk = defaultAndroidSdkPath();
  if (!sdk || !fs.existsSync(sdk)) {
    out.error('android-sdk', 'Android SDK', `Android SDK not found: ${sdk || '(unset)'}`);
  } else {
    const buildToolsDir = path.join(sdk, 'build-tools');
    const platformToolsDir = path.join(sdk, 'platform-tools');
    const hasBuildTools = fs.existsSync(buildToolsDir) && fs.readdirSync(buildToolsDir).length > 0;
    const hasPlatformTools = fs.existsSync(platformToolsDir);
    if (hasBuildTools && hasPlatformTools) {
      out.ok('android-sdk', 'Android SDK', sdk);
    } else {
      out.warning('android-sdk', 'Android SDK', 'SDK exists but build-tools or platform-tools look incomplete.', {
        sdk,
        hasBuildTools,
        hasPlatformTools,
      });
    }
  }

  const gradlew = process.platform === 'win32' ? path.join(androidDir, 'gradlew.bat') : path.join(androidDir, 'gradlew');
  if (!fs.existsSync(gradlew)) {
    out.warning('android-project', 'Android native project', 'android/gradlew is missing. Run a clean Android prebuild before building.');
  } else {
    out.ok('android-project', 'Android native project', 'android/gradlew is present.');
  }
}

function checkApk(out) {
  if (!fs.existsSync(apkPath)) {
    out.warning('apk-output', 'APK output', 'No release APK has been built yet.');
    return;
  }

  const stat = fs.statSync(apkPath);
  out.ok('apk-output', 'APK output', `${(stat.size / 1024 / 1024).toFixed(1)} MB`, {
    path: apkPath,
    updatedAt: stat.mtime.toISOString(),
  });
}

function runPreflight() {
  const out = createCollector();

  checkAppJson(out);
  checkAppProducerConfig(out);
  checkBundledBibles(out);
  checkAndroidTooling(out);
  checkApk(out);

  const errors = out.checks.filter((check) => check.status === 'error').length;
  const warnings = out.checks.filter((check) => check.status === 'warning').length;

  return {
    ok: errors === 0,
    generatedAt: new Date().toISOString(),
    summary: {
      checks: out.checks.length,
      errors,
      warnings,
    },
    checks: out.checks,
  };
}

function printHelp() {
  console.log(`
Usage:
  npm run producer:preflight
  node ./scripts/producer-preflight.cjs --json

Options:
  --json   Print machine-readable JSON.
  --help   Show this message.
`.trim());
}

function runCli() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    return 0;
  }

  const result = runPreflight();
  if (args.includes('--json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const check of result.checks) {
      const marker = check.status === 'ok' ? 'OK' : check.status === 'warning' ? 'WARN' : 'ERROR';
      console.log(`[${marker}] ${check.label}: ${check.message}`);
    }
    console.log(`\n${result.ok ? 'Ready' : 'Blocked'}: ${result.summary.errors} error(s), ${result.summary.warnings} warning(s).`);
  }

  return result.ok ? 0 : 1;
}

module.exports = { runPreflight };

if (require.main === module) {
  try {
    process.exit(runCli());
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
