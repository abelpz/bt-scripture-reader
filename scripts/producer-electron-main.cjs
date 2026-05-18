#!/usr/bin/env node
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');

const projectRoot = path.resolve(__dirname, '..');
const serverPath = path.join(projectRoot, 'scripts', 'producer-server.cjs');
const preloadPath = path.join(projectRoot, 'scripts', 'producer-electron-preload.cjs');
const smokeMode = process.argv.includes('--smoke');

let producerServer = null;
let mainWindow = null;

if (smokeMode) {
  app.setPath('userData', path.join(os.tmpdir(), `scripture-reader-producer-smoke-${process.pid}`));
  app.disableHardwareAcceleration();
}

function nodeExecutable() {
  return process.env.npm_node_execpath || process.env.NODE || 'node';
}

function getOpenPort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => {
        if (!address || typeof address === 'string') {
          reject(new Error('Could not allocate a local producer port.'));
          return;
        }
        resolve(address.port);
      });
    });
  });
}

function waitForProducer(url, timeoutMs = 20000) {
  const startedAt = Date.now();

  return new Promise((resolve, reject) => {
    const poll = () => {
      const req = http.get(`${url}/api/state`, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode >= 200 && res.statusCode < 500) {
          resolve();
          return;
        }
        retry();
      });
      req.on('error', retry);
      req.setTimeout(1000, () => {
        req.destroy();
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error('Producer server did not become ready in time.'));
        return;
      }
      setTimeout(poll, 250);
    };

    poll();
  });
}

async function startProducerServer() {
  const port = await getOpenPort();
  const url = `http://127.0.0.1:${port}`;
  const child = spawn(nodeExecutable(), [serverPath, '--host', '127.0.0.1', '--port', String(port)], {
    cwd: projectRoot,
    env: {
      ...process.env,
      PRODUCER_DESKTOP: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  producerServer = child;

  child.stdout.on('data', (chunk) => {
    console.log(chunk.toString().trimEnd());
  });
  child.stderr.on('data', (chunk) => {
    console.error(chunk.toString().trimEnd());
  });
  child.on('exit', (code, signal) => {
    producerServer = null;
    if (!app.isQuitting && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('producer-server-exit', { code, signal });
    }
  });

  await waitForProducer(url);
  return url;
}

function stopProducerServer() {
  if (!producerServer || producerServer.killed) return;
  producerServer.kill();
  producerServer = null;
}

async function createWindow() {
  const producerUrl = await startProducerServer();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 980,
    minHeight: 720,
    title: 'Scripture Reader Producer',
    backgroundColor: '#121212',
    show: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (!app.isQuitting) {
      stopProducerServer();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(producerUrl);
}

async function runSmokeCheck() {
  const producerUrl = await startProducerServer();
  const errors = [];
  const smokeWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    show: false,
    backgroundColor: '#121212',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  smokeWindow.webContents.on('console-message', (event) => {
    const level = typeof event.level === 'number' ? event.level : 0;
    const message = typeof event.message === 'string' ? event.message : '';
    if (level >= 3) errors.push(message);
  });

  await smokeWindow.loadURL(producerUrl);
  const result = await smokeWindow.webContents.executeJavaScript(`
    (() => {
      const required = [
        '#pane-build.active',
        '#pane-app',
        '#pane-bibles',
        '#pane-recipes',
        '#sourceLocalTab.active',
        '#sourceDoor43Tab',
        '#apkInfo',
        '#preflightSummary',
        '#appPreview',
        '#icons',
        '#iconFolderReview',
        '#bibles',
        '#recipes'
      ];
      const missing = required.filter((selector) => !document.querySelector(selector));
      return {
        title: document.title,
        desktopBridge: window.producerDesktop?.isDesktop === true,
        hasDirectoryPicker: typeof window.producerDesktop?.pickDirectory === 'function',
        navCount: document.querySelectorAll('.nav-button').length,
        buildInitiallyDisabled: document.querySelector('#buildStepButton')?.disabled === true,
        missing
      };
    })()
  `);

  smokeWindow.destroy();
  if (errors.length > 0) {
    throw new Error(`Producer dashboard console errors: ${errors.join(' | ')}`);
  }
  if (
    result.title !== 'Scripture Reader Producer' ||
    !result.desktopBridge ||
    !result.hasDirectoryPicker ||
    !result.buildInitiallyDisabled ||
    result.navCount !== 4 ||
    result.missing.length > 0
  ) {
    throw new Error(`Producer dashboard smoke check failed: ${JSON.stringify(result)}`);
  }

  console.log(`Producer desktop smoke check: ${producerUrl}`);
}

function pickFilters(kind) {
  if (kind === 'icon') {
    return [{ name: 'PNG images', extensions: ['png'] }];
  }
  if (kind === 'bible') {
    return [
      { name: 'Bible files', extensions: ['zip', 'usfm', 'sfm'] },
      { name: 'ZIP archives', extensions: ['zip'] },
      { name: 'USFM files', extensions: ['usfm', 'sfm'] },
    ];
  }
  return [{ name: 'All files', extensions: ['*'] }];
}

ipcMain.handle('producer:pick-file', async (_event, options = {}) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: options.title || 'Choose file',
    properties: ['openFile'],
    filters: pickFilters(options.kind),
  });

  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('producer:pick-directory', async (_event, options = {}) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: options.title || 'Choose folder',
    properties: ['openDirectory'],
  });

  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('producer:save-apk', async (_event, sourcePath) => {
  if (!sourcePath || !fs.existsSync(sourcePath)) {
    throw new Error('APK file does not exist yet.');
  }

  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Save APK',
    defaultPath: path.basename(sourcePath),
    filters: [{ name: 'Android APK', extensions: ['apk'] }],
  });

  if (result.canceled || !result.filePath) return null;
  fs.copyFileSync(sourcePath, result.filePath);
  return result.filePath;
});

ipcMain.handle('producer:show-item-in-folder', async (_event, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) return false;
  shell.showItemInFolder(filePath);
  return true;
});

app.on('before-quit', () => {
  app.isQuitting = true;
  stopProducerServer();
});

app.whenReady().then(() => {
  if (smokeMode) {
    void runSmokeCheck()
      .then(() => {
        stopProducerServer();
        app.quit();
      })
      .catch((error) => {
        console.error(error instanceof Error ? error.message : String(error));
        app.exit(1);
      });
    return;
  }

  void createWindow().catch((error) => {
    dialog.showErrorBox('Scripture Reader Producer', error instanceof Error ? error.message : String(error));
    app.quit();
  });
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    void createWindow();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
