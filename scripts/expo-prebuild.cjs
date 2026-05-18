#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');

function printHelp() {
  console.log(`
Usage:
  node ./scripts/expo-prebuild.cjs --platform android [--clean]
  node ./scripts/expo-prebuild.cjs --platform ios [--clean]
  node ./scripts/expo-prebuild.cjs --platform all [--clean]

Options:
  --platform, -p   android, ios, or all. Defaults to all.
  --clean          Recreate generated native folders from app.json.
  --install        Allow Expo prebuild to install native dependency changes.
  --help           Show this message.

By default this wrapper passes --no-install and uses the top-level @expo/cli
copy when available. That avoids the SDK 54 Windows prebuild issue where
npm exec expo can resolve an older glob implementation and leave HelloWorld
native resources behind.
`.trim());
}

function resolveExpoCli() {
  const directCli = path.join(projectRoot, 'node_modules', '@expo', 'cli', 'build', 'bin', 'cli');
  if (fs.existsSync(directCli)) {
    return directCli;
  }

  return require.resolve('expo/bin/cli', { paths: [projectRoot] });
}

function parseArgs(rawArgs) {
  const parsed = {
    platform: 'all',
    clean: false,
    install: false,
    help: false,
    rest: [],
  };

  for (let index = 0; index < rawArgs.length; index += 1) {
    const arg = rawArgs[index];

    if (arg === '--help' || arg === '-h') {
      parsed.help = true;
    } else if (arg === '--clean') {
      parsed.clean = true;
    } else if (arg === '--install') {
      parsed.install = true;
    } else if (arg === '--platform' || arg === '-p') {
      const value = rawArgs[index + 1];
      if (!value) {
        throw new Error(`${arg} requires android, ios, or all.`);
      }
      parsed.platform = value;
      index += 1;
    } else {
      parsed.rest.push(arg);
    }
  }

  if (!['android', 'ios', 'all'].includes(parsed.platform)) {
    throw new Error(`Unsupported platform "${parsed.platform}". Use android, ios, or all.`);
  }

  return parsed;
}

function run() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return 0;
  }

  const expoCli = resolveExpoCli();
  const expoArgs = ['prebuild'];

  if (args.clean) {
    expoArgs.push('--clean');
  }

  expoArgs.push('--platform', args.platform);

  if (!args.install) {
    expoArgs.push('--no-install');
  }

  expoArgs.push(...args.rest);

  const env = {
    ...process.env,
    EXPO_NO_CACHE: '1',
  };

  console.log(`Running: node ${path.relative(projectRoot, expoCli)} ${expoArgs.join(' ')}`);

  const result = spawnSync(process.execPath, [expoCli, ...expoArgs], {
    cwd: projectRoot,
    env,
    stdio: 'inherit',
  });

  if (result.error) {
    console.error(`Failed to start Expo prebuild: ${result.error.message}`);
    return 1;
  }
  if (result.signal) {
    console.error(`Expo prebuild terminated by signal: ${result.signal}`);
    return 1;
  }
  if (result.status !== 0) {
    console.error(`Expo prebuild exited with code ${result.status === null ? 1 : result.status}.`);
  }
  return result.status === null ? 1 : result.status;
}

try {
  process.exit(run());
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
