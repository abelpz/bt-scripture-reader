#!/usr/bin/env node
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const androidDir = path.join(projectRoot, 'android');

function printHelp() {
  console.log(`
Usage:
  npm run build:android:apk
  npm run build:android:apk:clean

Options:
  --clean, --reset-native   Recreate ./android from app.json before building.
  --skip-app-config         Do not apply app name/package/icon config first.
  --app-config <path>       Use a custom app config path.
  --skip-bundle-bibles      Do not regenerate bundled Bible assets first.
  --bundle-config <path>    Use a custom bundled Bible config.
  --skip-prebuild           Build the current ./android folder as-is.
  --gradle-clean            Run Gradle clean before assembleRelease.
  --no-gradle-clean         Skip Gradle clean even when --clean is used.
  --help                    Show this message.

The APK is written to:
  android/app/build/outputs/apk/release/app-release.apk
`.trim());
}

function parseArgs(rawArgs) {
  const parsed = {
    cleanNative: false,
    skipAppConfig: false,
    appConfig: null,
    skipBundleBibles: false,
    bundleConfig: null,
    skipPrebuild: false,
    gradleClean: false,
    noGradleClean: false,
    help: false,
  };

  for (let index = 0; index < rawArgs.length; index += 1) {
    const arg = rawArgs[index];
    if (arg === '--help' || arg === '-h') {
      parsed.help = true;
    } else if (arg === '--clean' || arg === '--reset-native') {
      parsed.cleanNative = true;
      parsed.gradleClean = true;
    } else if (arg === '--skip-app-config') {
      parsed.skipAppConfig = true;
    } else if (arg === '--app-config') {
      const value = rawArgs[index + 1];
      if (!value) {
        throw new Error('--app-config requires a path.');
      }
      parsed.appConfig = value;
      index += 1;
    } else if (arg === '--skip-bundle-bibles') {
      parsed.skipBundleBibles = true;
    } else if (arg === '--bundle-config') {
      const value = rawArgs[index + 1];
      if (!value) {
        throw new Error('--bundle-config requires a path.');
      }
      parsed.bundleConfig = value;
      index += 1;
    } else if (arg === '--skip-prebuild') {
      parsed.skipPrebuild = true;
    } else if (arg === '--gradle-clean') {
      parsed.gradleClean = true;
    } else if (arg === '--no-gradle-clean') {
      parsed.noGradleClean = true;
    } else {
      throw new Error(`Unknown option "${arg}". Run with --help for usage.`);
    }
  }

  return parsed;
}

function runAppConfigPrep(configPath) {
  const appConfigScript = path.join(projectRoot, 'scripts', 'apply-app-config.cjs');
  const args = [appConfigScript];
  if (configPath) {
    args.push('--config', configPath);
  }

  runCommand(process.execPath, args, {
    cwd: projectRoot,
    env: process.env,
  });
}

function runBundledBiblePrep(configPath) {
  const bundleScript = path.join(projectRoot, 'scripts', 'bundle-bibles.cjs');
  const args = [bundleScript];
  if (configPath) {
    args.push('--config', configPath);
  }

  runCommand(process.execPath, args, {
    cwd: projectRoot,
    env: process.env,
  });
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

function runCommand(command, args, options) {
  console.log(`Running: ${command} ${args.join(' ')}`);
  const useShell = process.platform === 'win32' && /\.(?:bat|cmd)$/i.test(command);
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: useShell,
    ...options,
  });

  if (result.error) {
    console.error(`Failed to start command: ${result.error.message}`);
    process.exit(1);
  }
  if (result.signal) {
    console.error(`Command terminated by signal: ${result.signal}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`Command exited with code ${result.status === null ? 1 : result.status}.`);
    process.exit(result.status === null ? 1 : result.status);
  }
}

function runPrebuild(cleanNative) {
  const prebuildScript = path.join(projectRoot, 'scripts', 'expo-prebuild.cjs');
  const args = [prebuildScript, '--platform', 'android'];

  if (cleanNative) {
    args.push('--clean');
  }

  runCommand(process.execPath, args, {
    cwd: projectRoot,
    env: {
      ...process.env,
      EXPO_NO_CACHE: '1',
    },
  });
}

function runGradle({ gradleClean, noGradleClean }) {
  const gradlew = process.platform === 'win32'
    ? path.join(androidDir, 'gradlew.bat')
    : path.join(androidDir, 'gradlew');

  if (!fs.existsSync(gradlew)) {
    throw new Error('Missing android/gradlew. Run npm run prebuild:android first.');
  }

  const androidSdk = defaultAndroidSdkPath();
  const env = {
    ...process.env,
    ANDROID_HOME: androidSdk,
    ANDROID_SDK_ROOT: androidSdk,
    NODE_ENV: process.env.NODE_ENV || 'production',
  };

  const gradleArgs = [];
  if (gradleClean && !noGradleClean) {
    gradleArgs.push('clean');
  }
  gradleArgs.push('assembleRelease');

  runCommand(gradlew, gradleArgs, {
    cwd: androidDir,
    env,
  });
}

function printApkResult() {
  const apkPath = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');

  if (!fs.existsSync(apkPath)) {
    throw new Error(`Release APK was not found at ${apkPath}`);
  }

  const sizeMb = fs.statSync(apkPath).size / 1024 / 1024;
  console.log(`Built APK: ${apkPath}`);
  console.log(`Size: ${sizeMb.toFixed(1)} MB`);
}

function run() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return 0;
  }

  if (!args.skipAppConfig) {
    runAppConfigPrep(args.appConfig);
  }

  if (!args.skipBundleBibles) {
    runBundledBiblePrep(args.bundleConfig);
  }

  if (!args.skipPrebuild) {
    runPrebuild(args.cleanNative);
  }

  runGradle(args);
  printApkResult();
  return 0;
}

try {
  process.exit(run());
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
