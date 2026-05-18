#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const projectRoot = path.resolve(__dirname, '..');
const defaultConfigPath = path.join(projectRoot, 'builder', 'app-config.json');
const appJsonPath = path.join(projectRoot, 'app.json');
const defaultAndroidIconBackgroundColor = '#121212';
const androidLegacyIconTarget = 'assets/android-icon.png';

const iconTargets = {
  iosLight: 'assets/ios-light.png',
  iosDark: 'assets/ios-dark.png',
  iosTinted: 'assets/ios-tinted.png',
  androidAdaptiveForeground: 'assets/adaptive-icon.png',
  androidMonochrome: 'assets/ios-tinted.png',
  splash: 'assets/splash-icon-light.png',
  splashBackground: 'assets/images/splash-icon.png',
};

function printHelp() {
  console.log(`
Usage:
  node ./scripts/apply-app-config.cjs
  node ./scripts/apply-app-config.cjs --config ./builder/app-config.json

Config shape:
  {
    "name": "Scripture Reader",
    "androidPackage": "org.bttoolkit.scripturereader",
    "iosBundleIdentifier": "org.bttoolkit.scripturereader",
    "androidIconBackgroundColor": "#121212",
    "icons": {
      "iosLight": "C:/path/to/ios-light.png",
      "iosDark": "C:/path/to/ios-dark.png",
      "iosTinted": "C:/path/to/ios-tinted.png",
      "androidAdaptiveForeground": "C:/path/to/adaptive-icon.png",
      "androidMonochrome": "C:/path/to/android-monochrome.png",
      "splash": "C:/path/to/splash-icon.png",
      "splashBackground": "C:/path/to/startup-background.png"
    }
  }

Missing fields are ignored. Icon changes require a clean native prebuild before
building the APK so Android/iOS launcher resources are regenerated.
`.trim());
}

function parseArgs(rawArgs) {
  const args = {
    configPath: defaultConfigPath,
    help: false,
  };

  for (let index = 0; index < rawArgs.length; index += 1) {
    const arg = rawArgs[index];
    if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else if (arg === '--config') {
      const value = rawArgs[index + 1];
      if (!value) throw new Error('--config requires a path.');
      args.configPath = path.resolve(projectRoot, value);
      index += 1;
    } else {
      throw new Error(`Unknown option "${arg}". Run with --help for usage.`);
    }
  }

  return args;
}

function readJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function parseHexColor(value, fieldName = 'androidIconBackgroundColor') {
  const raw = String(value ?? '').trim();
  if (!raw) return defaultAndroidIconBackgroundColor;
  const match = /^#?([0-9a-fA-F]{6})$/.exec(raw);
  if (!match) {
    throw new Error(`${fieldName} must be a 6-digit hex color such as #121212.`);
  }
  return `#${match[1].toLowerCase()}`;
}

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function setIfDifferent(target, key, value) {
  if (target[key] === value) return false;
  target[key] = value;
  return true;
}

function assertPackageName(value, fieldName) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return null;
  if (!/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(trimmed)) {
    throw new Error(`${fieldName} must look like a reverse-DNS package id.`);
  }
  return trimmed;
}

function assertPng(filePath, fieldName) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`${fieldName} icon file does not exist: ${filePath}`);
  }
  if (path.extname(filePath).toLowerCase() !== '.png') {
    throw new Error(`${fieldName} must point to a PNG file for Expo app icons.`);
  }
}

function copyIconAssets(icons = {}) {
  let copied = 0;

  for (const [key, targetRelative] of Object.entries(iconTargets)) {
    const source = icons[key];
    if (!source) continue;

    const sourcePath = path.resolve(projectRoot, String(source));
    assertPng(sourcePath, key);

    const targetPath = path.join(projectRoot, targetRelative);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.copyFileSync(sourcePath, targetPath);
    copied += 1;
    console.log(`Copied ${key}: ${targetRelative}`);
  }

  return copied;
}

function createAndroidLegacyIcon(backgroundColor) {
  const sourcePath = path.join(projectRoot, iconTargets.androidAdaptiveForeground);
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Android adaptive foreground icon is missing: ${iconTargets.androidAdaptiveForeground}`);
  }

  const targetPath = path.join(projectRoot, androidLegacyIconTarget);
  const foreground = PNG.sync.read(fs.readFileSync(sourcePath));
  const background = hexToRgb(backgroundColor);
  const output = new PNG({ width: foreground.width, height: foreground.height });

  for (let index = 0; index < foreground.data.length; index += 4) {
    const alpha = foreground.data[index + 3] / 255;
    output.data[index] = Math.round(foreground.data[index] * alpha + background.r * (1 - alpha));
    output.data[index + 1] = Math.round(foreground.data[index + 1] * alpha + background.g * (1 - alpha));
    output.data[index + 2] = Math.round(foreground.data[index + 2] * alpha + background.b * (1 - alpha));
    output.data[index + 3] = 255;
  }

  const next = PNG.sync.write(output);
  if (fs.existsSync(targetPath) && Buffer.compare(fs.readFileSync(targetPath), next) === 0) {
    return false;
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, next);
  console.log(`Generated Android legacy icon: ${androidLegacyIconTarget}`);
  return true;
}

function applyExpoConfig(config, androidIconBackgroundColor) {
  const appJson = readJson(appJsonPath, null);
  if (!appJson?.expo) {
    throw new Error('app.json is missing an expo config object.');
  }

  let changed = false;
  const expo = appJson.expo;
  const name = String(config.name ?? '').trim();
  const androidPackage = assertPackageName(config.androidPackage, 'androidPackage');
  const iosBundleIdentifier = assertPackageName(config.iosBundleIdentifier, 'iosBundleIdentifier');

  if (name && expo.name !== name) {
    expo.name = name;
    changed = true;
  }

  expo.ios = expo.ios ?? {};
  expo.android = expo.android ?? {};
  expo.android.adaptiveIcon = expo.android.adaptiveIcon ?? {};

  if (iosBundleIdentifier && expo.ios.bundleIdentifier !== iosBundleIdentifier) {
    expo.ios.bundleIdentifier = iosBundleIdentifier;
    changed = true;
  }

  if (androidPackage && expo.android.package !== androidPackage) {
    expo.android.package = androidPackage;
    changed = true;
  }

  changed = setIfDifferent(expo.android, 'icon', `./${androidLegacyIconTarget}`) || changed;
  changed = setIfDifferent(expo.android.adaptiveIcon, 'foregroundImage', `./${iconTargets.androidAdaptiveForeground}`) || changed;
  changed = setIfDifferent(expo.android.adaptiveIcon, 'backgroundColor', androidIconBackgroundColor) || changed;
  changed = setIfDifferent(expo.android.adaptiveIcon, 'monochromeImage', `./${iconTargets.androidMonochrome}`) || changed;

  if (config.icons?.splashBackground) {
    expo.extra = expo.extra ?? {};
    changed = setIfDifferent(expo.extra, 'defaultSplashBackgroundEnabled', true) || changed;
  } else if (expo.extra && Object.prototype.hasOwnProperty.call(expo.extra, 'defaultSplashBackgroundEnabled')) {
    delete expo.extra.defaultSplashBackgroundEnabled;
    if (Object.keys(expo.extra).length === 0) {
      delete expo.extra;
    }
    changed = true;
  }

  if (changed) {
    writeJson(appJsonPath, appJson);
  }

  return changed;
}

function run() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return 0;
  }

  const hasConfig = fs.existsSync(args.configPath);
  const config = hasConfig ? readJson(args.configPath, {}) : {};
  const androidIconBackgroundColor = parseHexColor(config.androidIconBackgroundColor);
  const copied = hasConfig ? copyIconAssets(config.icons) : 0;
  const generatedAndroidIcon = createAndroidLegacyIcon(androidIconBackgroundColor);
  const changedExpoConfig = applyExpoConfig(config, androidIconBackgroundColor);

  if (!hasConfig) {
    console.log(`No app config found at ${args.configPath}; ensured default Android icon config.`);
  }

  if (copied === 0 && !generatedAndroidIcon && !changedExpoConfig) {
    console.log('App config already applied.');
  } else {
    console.log(
      `Applied app config (${copied} icon file(s), Android legacy icon: ${generatedAndroidIcon ? 'yes' : 'no'}, app.json changed: ${
        changedExpoConfig ? 'yes' : 'no'
      }).`,
    );
  }

  return 0;
}

try {
  process.exit(run());
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
