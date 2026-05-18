#!/usr/bin/env node
const path = require('path');
const { spawn } = require('child_process');

const electronPath = require('electron');
const projectRoot = path.resolve(__dirname, '..');
const mainPath = path.join(projectRoot, 'scripts', 'producer-electron-main.cjs');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, [mainPath, ...process.argv.slice(2)], {
  cwd: projectRoot,
  env,
  stdio: 'inherit',
  windowsHide: false,
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});

child.on('error', (error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
