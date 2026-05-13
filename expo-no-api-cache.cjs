#!/usr/bin/env node
/** Sets EXPO_NO_CACHE=1 so Expo CLI does not cache API responses (avoids Node 22 "Body has already been read" during doctor fetches). */
const { spawnSync } = require('child_process');

process.env.EXPO_NO_CACHE = '1';

const expoCli = require.resolve('expo/bin/cli');
const passArgs = process.argv.slice(2);
const childArgs = [expoCli, ...(passArgs.length > 0 ? passArgs : ['start'])];

const result = spawnSync(process.execPath, childArgs, {
  stdio: 'inherit',
  env: process.env,
  cwd: __dirname,
});

process.exit(result.status === null ? 1 : result.status);
