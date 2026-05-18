#!/usr/bin/env node
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const { runPreflight } = require('./producer-preflight.cjs');

const projectRoot = path.resolve(__dirname, '..');
const builderDir = path.join(projectRoot, 'builder');
const appConfigPath = path.join(builderDir, 'app-config.json');
const bundledBiblesPath = path.join(builderDir, 'bundled-bibles.json');
const door43CacheDir = path.join(builderDir, 'door43-cache');
const recipesDir = path.join(builderDir, 'recipes');
const apkPath = path.join(projectRoot, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const door43Host = 'https://git.door43.org';

const defaultAppConfig = {
  name: 'Scripture Reader',
  androidPackage: 'org.bttoolkit.scripturereader',
  iosBundleIdentifier: 'org.bttoolkit.scripturereader',
  androidIconBackgroundColor: '#121212',
  icons: {},
};

const defaultBundledBiblesConfig = {
  bibles: [],
};

const producerFallbackLanguages = [
  { lc: 'en', ln: 'English', ang: 'English', gw: true, ld: 'ltr' },
  { lc: 'es-419', ln: 'Espanol (Latinoamerica)', ang: 'Spanish (Latin America)', gw: true, ld: 'ltr' },
  { lc: 'fr', ln: 'Francais', ang: 'French', gw: true, ld: 'ltr' },
  { lc: 'pt-br', ln: 'Portugues (Brasil)', ang: 'Portuguese (Brazil)', gw: true, ld: 'ltr' },
  { lc: 'id', ln: 'Bahasa Indonesia', ang: 'Indonesian', gw: true, ld: 'ltr' },
  { lc: 'xsu', ln: 'Sanuma', ang: 'Sanuma', ld: 'ltr' },
];

let activeJob = null;
let lastJob = null;
let activeJobChild = null;

function parseArgs(rawArgs) {
  const args = { port: Number(process.env.PRODUCER_PORT || 4545), host: '127.0.0.1', help: false };

  for (let index = 0; index < rawArgs.length; index += 1) {
    const arg = rawArgs[index];
    if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else if (arg === '--port' || arg === '-p') {
      const value = Number(rawArgs[index + 1]);
      if (!Number.isInteger(value) || value <= 0) throw new Error('--port requires a positive integer.');
      args.port = value;
      index += 1;
    } else if (arg === '--host') {
      const value = rawArgs[index + 1];
      if (!value) throw new Error('--host requires a value.');
      args.host = value;
      index += 1;
    } else {
      throw new Error(`Unknown option "${arg}".`);
    }
  }

  return args;
}

function printHelp() {
  console.log(`
Usage:
  npm run producer
  node ./scripts/producer-server.cjs --port 4545

Options:
  --host <host>   Host to bind. Defaults to 127.0.0.1.
  --port <port>   Port to bind. Defaults to 4545.
  --help          Show this message.
`.trim());
}

function readJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function slug(value, fallback = 'item') {
  const normalized = String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
  return normalized.replace(/^-+|-+$/g, '') || fallback;
}

function toPosix(value) {
  return value.replace(/\\/g, '/');
}

function catalogEnvelopeData(body) {
  if (Array.isArray(body)) return body;
  if (isRecord(body) && Array.isArray(body.data)) return body.data;
  if (isRecord(body) && isRecord(body.data)) {
    if (Array.isArray(body.data.data)) return body.data.data;
    if (Array.isArray(body.data.results)) return body.data.results;
  }
  if (isRecord(body) && Array.isArray(body.results)) return body.results;
  return [];
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': 'ScriptureReaderProducer/1.0' },
  });
  if (!response.ok) {
    throw new Error(`Door43 HTTP ${response.status}`);
  }
  return response.json();
}

function mapDoor43Language(item) {
  if (!isRecord(item)) return null;
  const lc = typeof item.lc === 'string' ? item.lc.trim() : '';
  if (!lc) return null;
  const ln =
    typeof item.ln === 'string' && item.ln.trim()
      ? item.ln.trim()
      : typeof item.ang === 'string' && item.ang.trim()
        ? item.ang.trim()
        : lc;
  const ang = typeof item.ang === 'string' && item.ang.trim() ? item.ang.trim() : undefined;
  const ldRaw = item.ld ?? item.direction;
  const ld = ldRaw === 'rtl' || ldRaw === 'RTL' ? 'rtl' : ldRaw === 'ltr' || ldRaw === 'LTR' ? 'ltr' : undefined;
  const gw = item.gw === true;
  return { lc, ln, ang, ld, ...(gw ? { gw: true } : {}) };
}

function languageMatchesSearch(lang, query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return true;
  return [lang.lc, lang.ln, lang.ang].filter(Boolean).some((part) => String(part).toLowerCase().includes(q));
}

function sortDoor43Languages(languages) {
  return [...languages].sort((a, b) => {
    const ag = a.gw ? 1 : 0;
    const bg = b.gw ? 1 : 0;
    if (bg !== ag) return bg - ag;
    return a.ln.localeCompare(b.ln, undefined, { sensitivity: 'base' });
  });
}

async function fetchDoor43Languages(query = '') {
  const url = new URL(`${door43Host}/api/v1/catalog/list/languages`);
  url.searchParams.append('stage', 'prod');
  url.searchParams.append('subject', 'Bible');
  url.searchParams.append('subject', 'Aligned Bible');

  try {
    const body = await fetchJson(url.toString());
    const seen = new Set();
    const languages = [];
    for (const row of catalogEnvelopeData(body)) {
      const lang = mapDoor43Language(row);
      if (!lang) continue;
      const key = lang.lc.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      languages.push(lang);
    }

    return {
      source: 'network',
      languages: sortDoor43Languages(languages).filter((lang) => languageMatchesSearch(lang, query)).slice(0, 80),
    };
  } catch {
    return {
      source: 'fallback',
      languages: sortDoor43Languages(producerFallbackLanguages)
        .filter((lang) => languageMatchesSearch(lang, query))
        .slice(0, 80),
    };
  }
}

function isScriptureCatalogRow(row) {
  const subject = String(row.subject ?? row.repo?.subject ?? '').toLowerCase();
  const flavor = String(row.flavor ?? row.repo?.flavor ?? row.flavor_type ?? '').toLowerCase();
  const fmt = String(row.content_format ?? row.format ?? '').toLowerCase();
  const name = String(row.name ?? row.repo?.name ?? '');
  if (flavor.includes('scripture')) return true;
  if (fmt.includes('usfm')) return true;
  if (subject.includes('bible') && !subject.includes('obs')) return true;
  if (/_ult$|_ulb$|_ust$|_udb$|_glt$|_gst$/i.test(name)) return true;
  return false;
}

function door43RowTitle(row) {
  return row.title?.trim?.() || row.name?.trim?.() || row.identifier?.trim?.() || 'Bible';
}

function door43RowRepositoryLabel(row) {
  const owner = row.repo?.owner?.username ?? row.repo?.owner?.login ?? row.owner?.username ?? row.owner?.login;
  const name = row.name ?? row.repo?.name;
  return [owner, name].filter(Boolean).join('/');
}

function door43RowMatchesSearch(row, query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return true;
  return `${row.title ?? ''} ${row.name ?? ''} ${row.identifier ?? ''}`.toLowerCase().includes(q);
}

const iconFolderMatchRules = [
  {
    key: 'iosLight',
    exact: ['ios-light.png', 'icon-light.png', 'app-icon-light.png', 'icon.png', 'app-icon.png'],
    includes: ['ios-light', 'icon-light'],
  },
  {
    key: 'iosDark',
    exact: ['ios-dark.png', 'icon-dark.png', 'app-icon-dark.png'],
    includes: ['ios-dark', 'icon-dark'],
  },
  {
    key: 'iosTinted',
    exact: ['ios-tinted.png', 'icon-tinted.png', 'app-icon-tinted.png', 'tinted.png'],
    includes: ['ios-tinted', 'icon-tinted'],
  },
  {
    key: 'androidAdaptiveForeground',
    exact: ['adaptive-icon.png', 'android-foreground.png', 'android-adaptive-foreground.png', 'foreground.png'],
    includes: ['adaptive-icon', 'android-foreground', 'adaptive-foreground'],
  },
  {
    key: 'androidMonochrome',
    exact: ['android-monochrome.png', 'monochrome.png', 'icon-monochrome.png'],
    includes: ['android-monochrome', 'monochrome'],
  },
  {
    key: 'splash',
    exact: ['splash-icon.png', 'splash.png', 'splash-icon-light.png'],
    includes: ['splash-icon', 'splash'],
  },
  {
    key: 'splashBackground',
    exact: ['splash-background.png', 'startup-background.png', 'launch-background.png'],
    includes: ['splash-background', 'startup-background', 'launch-background'],
  },
];

function scanIconFolder(folderPath) {
  const root = String(folderPath ?? '').trim();
  if (!root) throw new Error('Icon folder is required.');
  const absoluteRoot = path.resolve(projectRoot, root);
  const stat = fs.existsSync(absoluteRoot) ? fs.statSync(absoluteRoot) : null;
  if (!stat?.isDirectory()) {
    throw new Error(`Icon folder does not exist: ${absoluteRoot}`);
  }

  const files = fs
    .readdirSync(absoluteRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.png'))
    .map((entry) => ({
      name: entry.name,
      lower: entry.name.toLowerCase(),
      path: path.join(absoluteRoot, entry.name),
    }));

  const matches = {};
  const review = iconFolderMatchRules.map((rule) => {
    const exact = files.find((file) => rule.exact.includes(file.lower));
    const partial = exact || files.find((file) => rule.includes.some((needle) => file.lower.includes(needle)));
    const match = partial || null;
    if (match) {
      matches[rule.key] = match.path;
    }
    return {
      key: rule.key,
      fileName: match?.name ?? null,
      path: match?.path ?? null,
      status: match ? 'matched' : 'missing',
    };
  });

  return {
    folderPath: absoluteRoot,
    matches,
    review,
    pngCount: files.length,
  };
}

function mapDoor43Resource(row, index) {
  const owner = row.repo?.owner?.username ?? row.repo?.owner?.login ?? row.owner?.username ?? row.owner?.login ?? '';
  const name = row.name ?? row.repo?.name ?? '';
  return {
    id: `${owner}/${name}` || String(index),
    title: door43RowTitle(row),
    repositoryLabel: door43RowRepositoryLabel(row),
    name,
    owner,
    identifier: row.identifier,
    subject: row.subject ?? row.repo?.subject,
    release: row.release,
    row,
  };
}

async function searchDoor43Resources(language, query = '') {
  const lc = String(language ?? '').trim();
  if (!lc) throw new Error('Door43 language is required.');

  const url = new URL(`${door43Host}/api/v1/catalog/search`);
  url.searchParams.append('lang', lc);
  url.searchParams.append('stage', 'prod');
  url.searchParams.append('subject', 'Bible');
  url.searchParams.append('subject', 'Aligned Bible');
  url.searchParams.append('limit', '200');

  const body = await fetchJson(url.toString());
  return catalogEnvelopeData(body)
    .filter((row) => isRecord(row) && isScriptureCatalogRow(row))
    .filter((row) => door43RowMatchesSearch(row, query))
    .slice(0, 80)
    .map(mapDoor43Resource);
}

async function resolveDoor43Zipball(row) {
  if (row.release?.zipball_url) return row.release.zipball_url;
  const owner = row.repo?.owner?.username ?? row.repo?.owner?.login ?? row.owner?.username ?? row.owner?.login;
  const repoName = row.name ?? row.repo?.name;
  if (!owner || !repoName) return null;

  const body = await fetchJson(`${door43Host}/api/v1/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`);
  return body?.catalog?.prod?.zipball_url ?? null;
}

async function downloadDoor43ResourceToProducer(resource, language) {
  const row = resource.row ?? resource;
  const zipUrl = await resolveDoor43Zipball(row);
  if (!zipUrl) throw new Error('Door43 resource does not expose a downloadable ZIP.');

  fs.mkdirSync(door43CacheDir, { recursive: true });
  const owner = row.repo?.owner?.username ?? row.repo?.owner?.login ?? row.owner?.username ?? row.owner?.login ?? 'door43';
  const repoName = row.name ?? row.repo?.name ?? resource.name ?? 'resource';
  const filename = `${slug(language.lc || language.code || 'lang')}-${slug(owner)}-${slug(repoName)}.zip`;
  const targetPath = path.join(door43CacheDir, filename);

  const response = await fetch(zipUrl, { headers: { 'user-agent': 'ScriptureReaderProducer/1.0' } });
  if (!response.ok) throw new Error(`Door43 ZIP download failed (${response.status}).`);

  const bytes = Buffer.from(await response.arrayBuffer());
  fs.writeFileSync(targetPath, bytes);
  return targetPath;
}

function readBundledBiblesConfig() {
  return readJson(bundledBiblesPath, defaultBundledBiblesConfig);
}

function writeBundledBiblesConfig(value) {
  writeJson(bundledBiblesPath, value);
}

function appendBundledBible(entry) {
  const config = readBundledBiblesConfig();
  const bibles = Array.isArray(config.bibles) ? [...config.bibles] : [];
  let id = slug(entry.id, 'door43-bible');
  const baseId = id;
  let suffix = 2;
  while (bibles.some((item) => item?.id === id)) {
    id = `${baseId}-${suffix}`;
    suffix += 1;
  }
  const nextEntry = { ...entry, id };
  bibles.push(nextEntry);
  const next = { ...config, bibles };
  writeBundledBiblesConfig(next);
  return { config: next, entry: nextEntry };
}

function recipePathForId(id) {
  const safe = slug(id, 'recipe');
  return path.join(recipesDir, `${safe}.json`);
}

function readRecipe(id) {
  const recipePath = recipePathForId(id);
  if (!fs.existsSync(recipePath)) {
    throw new Error(`Recipe not found: ${id}`);
  }
  return readJson(recipePath, null);
}

function recipeSummary(recipe) {
  return {
    id: recipe.id,
    name: recipe.name,
    updatedAt: recipe.updatedAt,
    createdAt: recipe.createdAt,
    appName: recipe.appConfig?.name,
    androidPackage: recipe.appConfig?.androidPackage,
    bibleCount: Array.isArray(recipe.bundledBibles?.bibles) ? recipe.bundledBibles.bibles.length : 0,
  };
}

function listRecipes() {
  fs.mkdirSync(recipesDir, { recursive: true });
  return fs
    .readdirSync(recipesDir)
    .filter((entry) => entry.endsWith('.json'))
    .map((entry) => {
      try {
        return recipeSummary(readJson(path.join(recipesDir, entry), null));
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')));
}

function saveRecipeSnapshot({ id, name }) {
  const appConfig = readJson(appConfigPath, defaultAppConfig);
  const bundledBibles = readBundledBiblesConfig();
  const now = new Date().toISOString();
  const recipeId = slug(id || name || appConfig.name || 'recipe', 'recipe');
  const recipePath = recipePathForId(recipeId);
  const previous = readJson(recipePath, null);
  const recipe = {
    id: recipeId,
    name: String(name || previous?.name || appConfig.name || recipeId).trim(),
    createdAt: previous?.createdAt || now,
    updatedAt: now,
    appConfig: cloneJson(appConfig),
    bundledBibles: cloneJson(bundledBibles),
  };
  writeJson(recipePath, recipe);
  return recipe;
}

function loadRecipeSnapshot(id) {
  const recipe = readRecipe(id);
  if (!recipe?.appConfig || !recipe?.bundledBibles) {
    throw new Error(`Recipe is missing appConfig or bundledBibles: ${id}`);
  }
  writeJson(appConfigPath, recipe.appConfig);
  writeBundledBiblesConfig(recipe.bundledBibles);
  return recipe;
}

function deleteRecipeSnapshot(id) {
  const recipe = readRecipe(id);
  fs.rmSync(recipePathForId(recipe.id), { force: true });
  return recipeSummary(recipe);
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(body);
}

function sendText(res, status, body, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    'content-type': contentType,
    'cache-control': 'no-store',
  });
  res.end(body);
}

function imageContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return null;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        reject(new Error('Request body is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) {
        resolve({});
        return;
      }
      resolve(JSON.parse(raw));
    });
    req.on('error', reject);
  });
}

function apkInfo() {
  if (!fs.existsSync(apkPath)) {
    return { exists: false, path: apkPath };
  }
  const stat = fs.statSync(apkPath);
  return {
    exists: true,
    path: apkPath,
    sizeBytes: stat.size,
    sizeMb: Number((stat.size / 1024 / 1024).toFixed(1)),
    updatedAt: stat.mtime.toISOString(),
  };
}

function jobSnapshot(job) {
  if (!job) return null;
  return {
    id: job.id,
    task: job.task,
    status: job.status,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    exitCode: job.exitCode,
    log: job.log.join(''),
  };
}

function appendJobLog(job, chunk) {
  job.log.push(chunk.toString());
  if (job.log.length > 600) {
    job.log.splice(0, job.log.length - 600);
  }
}

function taskCommand(task) {
  const node = process.execPath;
  if (task === 'applyAppConfig') {
    return { command: node, args: [path.join(projectRoot, 'scripts', 'apply-app-config.cjs')] };
  }
  if (task === 'bundleBibles') {
    return { command: node, args: [path.join(projectRoot, 'scripts', 'bundle-bibles.cjs')] };
  }
  if (task === 'clearBundledBibles') {
    return { command: node, args: [path.join(projectRoot, 'scripts', 'bundle-bibles.cjs'), '--clear'] };
  }
  if (task === 'prebuildAndroidClean') {
    return { command: node, args: [path.join(projectRoot, 'scripts', 'expo-prebuild.cjs'), '--platform', 'android', '--clean'] };
  }
  if (task === 'buildAndroidApk') {
    return { command: node, args: [path.join(projectRoot, 'scripts', 'build-android-apk.cjs')] };
  }
  if (task === 'buildAndroidApkClean') {
    return { command: node, args: [path.join(projectRoot, 'scripts', 'build-android-apk.cjs'), '--clean'] };
  }
  if (task === 'typeCheck') {
    return { command: 'npm', args: ['run', 'type-check'] };
  }
  throw new Error(`Unknown task "${task}".`);
}

function startJob(task) {
  if (activeJob?.status === 'running') {
    throw new Error(`A job is already running: ${activeJob.task}`);
  }

  const command = taskCommand(task);
  const job = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    task,
    status: 'running',
    startedAt: new Date().toISOString(),
    finishedAt: null,
    exitCode: null,
    log: [],
  };

  appendJobLog(job, `> ${command.command} ${command.args.join(' ')}\n\n`);
  activeJob = job;
  lastJob = job;

  const child = spawn(command.command, command.args, {
    cwd: projectRoot,
    env: {
      ...process.env,
      FORCE_COLOR: '0',
    },
    shell: process.platform === 'win32' && command.command === 'npm',
  });

  child.stdout.on('data', (chunk) => appendJobLog(job, chunk));
  child.stderr.on('data', (chunk) => appendJobLog(job, chunk));
  child.on('error', (error) => {
    appendJobLog(job, `\n${error.message}\n`);
    job.exitCode = 1;
    job.status = 'failed';
    job.finishedAt = new Date().toISOString();
    activeJob = null;
  });
  child.on('close', (code, signal) => {
    if (activeJobChild === child) {
      activeJobChild = null;
    }
    job.exitCode = code ?? 1;
    job.status = code === 0 && !signal ? 'completed' : 'failed';
    job.finishedAt = new Date().toISOString();
    if (job.status === 'completed') {
      appendJobLog(job, `\nCompleted successfully.\n`);
    } else if (signal) {
      appendJobLog(job, `\nFailed: process terminated by signal ${signal}.\n`);
    } else {
      appendJobLog(job, `\nFailed: process exited with code ${job.exitCode}.\n`);
    }
    activeJob = null;
  });

  activeJobChild = child;
  return job;
}

function stopActiveJobChild() {
  if (activeJobChild && !activeJobChild.killed) {
    activeJobChild.kill();
  }
  activeJobChild = null;
}

function currentState() {
  return {
    appConfig: readJson(appConfigPath, defaultAppConfig),
    bundledBibles: readJson(bundledBiblesPath, defaultBundledBiblesConfig),
    recipes: listRecipes(),
    apk: apkInfo(),
    activeJob: jobSnapshot(activeJob),
    lastJob: jobSnapshot(lastJob),
  };
}

function serveApk(res) {
  if (!fs.existsSync(apkPath)) {
    sendJson(res, 404, { error: 'APK has not been built yet.' });
    return;
  }

  const stat = fs.statSync(apkPath);
  res.writeHead(200, {
    'content-type': 'application/vnd.android.package-archive',
    'content-length': stat.size,
    'content-disposition': 'attachment; filename="scripture-reader-release.apk"',
    'cache-control': 'no-store',
  });
  fs.createReadStream(apkPath).pipe(res);
}

function servePreviewImage(res, filePath) {
  const sourcePath = path.resolve(projectRoot, String(filePath ?? ''));
  const contentType = imageContentType(sourcePath);
  if (!contentType) {
    sendJson(res, 400, { error: 'Preview image must be PNG, JPEG, or WebP.' });
    return;
  }
  if (!fs.existsSync(sourcePath) || !fs.statSync(sourcePath).isFile()) {
    sendJson(res, 404, { error: 'Preview image does not exist.' });
    return;
  }

  const stat = fs.statSync(sourcePath);
  res.writeHead(200, {
    'content-type': contentType,
    'content-length': stat.size,
    'cache-control': 'no-store',
  });
  fs.createReadStream(sourcePath).pipe(res);
}

function serveVendorScript(res, name) {
  if (name !== 'iro.min.js') {
    sendJson(res, 404, { error: 'Vendor script not found.' });
    return;
  }

  const scriptPath = path.join(projectRoot, 'node_modules', '@jaames', 'iro', 'dist', 'iro.min.js');
  if (!fs.existsSync(scriptPath)) {
    sendJson(res, 404, { error: 'iro.js is not installed.' });
    return;
  }

  const stat = fs.statSync(scriptPath);
  res.writeHead(200, {
    'content-type': 'application/javascript; charset=utf-8',
    'content-length': stat.size,
    'cache-control': 'no-store',
  });
  fs.createReadStream(scriptPath).pipe(res);
}

async function handleApi(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/api/state') {
    sendJson(res, 200, currentState());
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/preflight') {
    sendJson(res, 200, runPreflight());
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/recipes') {
    sendJson(res, 200, { recipes: listRecipes() });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/recipes/save') {
    const body = await readBody(req);
    const recipe = saveRecipeSnapshot({
      id: body.id,
      name: body.name,
    });
    sendJson(res, 200, { ok: true, recipe: recipeSummary(recipe), recipes: listRecipes() });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/recipes/load') {
    const body = await readBody(req);
    const recipe = loadRecipeSnapshot(body.id);
    sendJson(res, 200, {
      ok: true,
      recipe: recipeSummary(recipe),
      appConfig: readJson(appConfigPath, defaultAppConfig),
      bundledBibles: readBundledBiblesConfig(),
      recipes: listRecipes(),
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/recipes/delete') {
    const body = await readBody(req);
    const recipe = deleteRecipeSnapshot(body.id);
    sendJson(res, 200, { ok: true, recipe, recipes: listRecipes() });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/door43/languages') {
    const query = url.searchParams.get('q') ?? '';
    const result = await fetchDoor43Languages(query);
    sendJson(res, 200, result);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/door43/resources') {
    const language = url.searchParams.get('language') ?? '';
    const query = url.searchParams.get('q') ?? '';
    const resources = await searchDoor43Resources(language, query);
    sendJson(res, 200, { resources });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/door43/add') {
    const body = await readBody(req);
    const language = body.language || {};
    const resource = body.resource;
    if (!resource) throw new Error('Door43 resource is required.');
    const zipPath = await downloadDoor43ResourceToProducer(resource, language);
    const title = resource.title || door43RowTitle(resource.row ?? resource);
    const repo = resource.repositoryLabel || door43RowRepositoryLabel(resource.row ?? resource);
    const { config, entry } = appendBundledBible({
      id: `${language.lc || language.code || 'door43'}-${resource.name || resource.identifier || title}`,
      source: toPosix(path.relative(projectRoot, zipPath)),
      label: title,
      languageGuess: {
        code: String(language.lc || language.code || '').trim().toLowerCase(),
        name: String(language.ln || language.name || '').trim() || undefined,
      },
      door43: {
        repository: repo,
        downloadedAt: new Date().toISOString(),
      },
    });
    sendJson(res, 200, { ok: true, entry, bundledBibles: config });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/app-config') {
    const body = await readBody(req);
    writeJson(appConfigPath, body);
    sendJson(res, 200, { ok: true, appConfig: body });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/icons/scan-folder') {
    const body = await readBody(req);
    sendJson(res, 200, scanIconFolder(body.folderPath));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/bundled-bibles') {
    const body = await readBody(req);
    const payload = Array.isArray(body.bibles) ? body : defaultBundledBiblesConfig;
    writeBundledBiblesConfig(payload);
    sendJson(res, 200, { ok: true, bundledBibles: payload });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/run') {
    const body = await readBody(req);
    const job = startJob(String(body.task || ''));
    sendJson(res, 202, { ok: true, job: jobSnapshot(job) });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/download/apk') {
    serveApk(res);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/preview/image') {
    servePreviewImage(res, url.searchParams.get('path'));
    return;
  }

  if (req.method === 'GET' && url.pathname.startsWith('/vendor/')) {
    serveVendorScript(res, path.basename(url.pathname));
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
}

function html() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Scripture Reader Producer</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #09090b;
      --surface: #0f0f12;
      --surface-2: #18181b;
      --surface-3: #27272a;
      --line: #27272a;
      --line-strong: #3f3f46;
      --text: #fafafa;
      --muted: #a1a1aa;
      --subtle: #71717a;
      --accent: #2dd4bf;
      --accent-soft: rgba(45, 212, 191, 0.12);
      --danger: #f87171;
      --danger-soft: rgba(248, 113, 113, 0.1);
      --warning: #facc15;
      --warning-soft: rgba(250, 204, 21, 0.1);
      --ok: #86efac;
      --ok-soft: rgba(134, 239, 172, 0.1);
      --shadow: rgba(0, 0, 0, 0.22);
    }
    * { box-sizing: border-box; }
    html, body { min-height: 100%; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 14px;
      line-height: 1.45;
    }
    button, input, textarea { font: inherit; }
    button { appearance: none; }
    h1, h2, h3, p { margin: 0; }
    h1 { font-size: 17px; line-height: 1.15; }
    h2 { font-size: 24px; line-height: 1.12; letter-spacing: -0.01em; }
    h3 { font-size: 14px; line-height: 1.2; }
    p, label, .hint { color: var(--muted); }
    label {
      font-size: 12px;
      font-weight: 800;
    }
    .app-shell {
      min-height: 100vh;
      display: grid;
      grid-template-rows: 72px minmax(0, 1fr);
    }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      border-bottom: 1px solid var(--line);
      padding: 0 22px;
      background: rgba(9, 9, 11, 0.96);
    }
    .brand {
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand-mark {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      display: grid;
      place-items: center;
      background: var(--surface-2);
      border: 1px solid var(--line);
      color: var(--accent);
      font-weight: 900;
    }
    .brand-copy {
      min-width: 0;
      display: grid;
      gap: 2px;
    }
    .brand-copy p,
    .pane-header p {
      color: var(--subtle);
      font-size: 13px;
      font-weight: 700;
    }
    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    .workspace {
      min-height: 0;
      display: grid;
      grid-template-columns: 230px minmax(0, 1fr);
    }
    .sidebar {
      min-height: 0;
      border-right: 1px solid var(--line);
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: #09090b;
    }
    .nav-button {
      width: 100%;
      min-height: 50px;
      border: 1px solid transparent;
      border-radius: 8px;
      padding: 10px 12px;
      background: transparent;
      color: var(--muted);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      text-align: left;
      font-weight: 900;
    }
    .nav-button span {
      color: inherit;
      font-size: 14px;
    }
    .nav-button small {
      color: var(--subtle);
      font-size: 12px;
      font-weight: 800;
    }
    .nav-button:hover {
      background: var(--surface);
      color: var(--text);
      border-color: var(--line);
    }
    .nav-button.active {
      background: var(--accent-soft);
      border-color: rgba(94, 217, 207, 0.32);
      color: var(--text);
    }
    .content {
      min-width: 0;
      min-height: 0;
      overflow: auto;
      padding: 24px;
    }
    .pane {
      display: none;
      width: min(1120px, 100%);
      margin: 0 auto;
    }
    .pane.active { display: block; }
    .pane-header {
      position: sticky;
      top: -24px;
      z-index: 6;
      display: flex;
      justify-content: space-between;
      gap: 16px;
      align-items: flex-start;
      margin-bottom: 18px;
      padding-top: 24px;
      padding-bottom: 14px;
      background: linear-gradient(180deg, var(--bg) 0%, var(--bg) 78%, rgba(9, 9, 11, 0));
    }
    .pane-title {
      display: grid;
      gap: 5px;
    }
    .panel-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      align-items: start;
    }
    .panel-grid.single { grid-template-columns: 1fr; }
    .panel-grid.build { grid-template-columns: minmax(0, 0.9fr) minmax(360px, 1.1fr); }
    .app-layout {
      display: grid;
      grid-template-columns: minmax(0, 0.9fr) minmax(380px, 1.1fr);
      gap: 14px;
      align-items: start;
    }
    .app-config-stack {
      display: grid;
      gap: 14px;
    }
    .panel-card {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 16px;
      box-shadow: 0 1px 2px var(--shadow);
    }
    .panel-card.full { grid-column: 1 / -1; }
    .sticky-panel {
      position: sticky;
      top: 0;
      z-index: 2;
    }
    .activity-card {
      grid-column: 2;
      grid-row: 1 / span 2;
      border-color: rgba(45, 212, 191, 0.28);
      box-shadow: 0 0 0 1px rgba(45, 212, 191, 0.05), 0 1px 2px var(--shadow);
    }
    .section-title {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 14px;
      margin-bottom: 14px;
    }
    .section-title p {
      margin-top: 3px;
      font-size: 13px;
    }
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .form-grid.single { grid-template-columns: 1fr; }
    .field {
      min-width: 0;
      display: grid;
      gap: 7px;
    }
    .field.full { grid-column: 1 / -1; }
    input, textarea {
      width: 100%;
      border: 1px solid var(--line);
      border-radius: 6px;
      background: var(--surface-2);
      color: var(--text);
      min-height: 40px;
      padding: 10px 11px;
      outline: none;
    }
    input::placeholder { color: var(--subtle); }
    input:focus,
    textarea:focus {
      border-color: rgba(94, 217, 207, 0.62);
      box-shadow: 0 0 0 3px rgba(94, 217, 207, 0.12);
    }
    textarea {
      min-height: 90px;
      resize: vertical;
      font-family: ui-monospace, "SFMono-Regular", Consolas, monospace;
      font-size: 13px;
      line-height: 1.45;
    }
    button, a.button {
      border: 1px solid var(--line);
      border-radius: 6px;
      min-height: 38px;
      padding: 0 12px;
      background: var(--surface-2);
      color: var(--text);
      font-weight: 900;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      text-decoration: none;
      cursor: pointer;
    }
    button:hover, a.button:hover {
      border-color: var(--line-strong);
      background: var(--surface-3);
    }
    button.primary {
      background: var(--accent);
      color: #08201e;
      border-color: var(--accent);
    }
    button.primary:hover { background: #7ce4dc; }
    button.danger { color: var(--danger); background: var(--danger-soft); border-color: rgba(242, 119, 114, 0.28); }
    button.ghost { background: transparent; }
    button:disabled { opacity: 0.45; cursor: not-allowed; }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .actions.end { justify-content: flex-end; }
    .config-card {
      display: grid;
      gap: 12px;
      background: var(--bg);
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 12px;
    }
    .stack { display: grid; gap: 12px; }
    .input-pick {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;
      align-items: center;
    }
    .color-control {
      display: grid;
      grid-template-columns: 46px minmax(0, 1fr);
      gap: 8px;
      align-items: center;
    }
    .color-swatch-button {
      width: 46px;
      min-height: 40px;
      padding: 0;
      border-radius: 8px;
      box-shadow: inset 0 0 0 3px rgba(255,255,255,0.08);
    }
    .color-picker-panel {
      display: grid;
      gap: 10px;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 12px;
      background: var(--bg);
    }
    .color-picker-shell {
      min-height: 224px;
      display: grid;
      place-items: center;
    }
    .color-picker-panel svg {
      display: block;
      overflow: visible;
    }
    .color-value-row {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .color-value {
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 8px;
      background: var(--surface);
    }
    .color-value span {
      display: block;
      color: var(--subtle);
      font-size: 10px;
      font-weight: 900;
      text-transform: uppercase;
    }
    .color-value strong {
      display: block;
      margin-top: 3px;
      color: var(--text);
      font-size: 12px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .color-presets {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .color-preset {
      width: 28px;
      height: 28px;
      min-height: 28px;
      border-radius: 999px;
      padding: 0;
      border: 1px solid var(--line-strong);
      box-shadow: inset 0 0 0 2px rgba(255,255,255,0.12);
    }
    .color-preset:hover {
      transform: translateY(-1px);
      border-color: var(--text);
    }
    .desktop-only { display: none; }
    body.desktop .desktop-only { display: inline-flex; }
    body.desktop .browser-only { display: none; }
    .status-pill,
    .badge {
      min-height: 28px;
      border-radius: 999px;
      padding: 4px 10px;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      color: var(--muted);
      background: var(--surface-2);
      border: 1px solid var(--line);
      font-size: 12px;
      font-weight: 900;
      white-space: nowrap;
    }
    .step-list {
      display: grid;
      gap: 10px;
      margin-bottom: 14px;
    }
    .step-card {
      display: grid;
      grid-template-columns: 40px minmax(0, 1fr) auto;
      gap: 12px;
      align-items: center;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 12px;
      background: var(--bg);
    }
    .step-card.ready {
      border-color: rgba(139, 217, 165, 0.34);
      background: var(--ok-soft);
    }
    .step-card.blocked {
      border-color: rgba(230, 184, 92, 0.34);
      background: var(--warning-soft);
    }
    .step-number {
      width: 32px;
      height: 32px;
      border-radius: 999px;
      display: grid;
      place-items: center;
      background: var(--surface-2);
      color: var(--accent);
      font-weight: 900;
    }
    .step-card strong {
      display: block;
      color: var(--text);
    }
    details.advanced {
      margin-top: 14px;
      border-top: 1px solid var(--line);
      padding-top: 12px;
    }
    details.advanced summary {
      color: var(--muted);
      cursor: pointer;
      font-weight: 900;
      margin-bottom: 10px;
    }
    .status {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--muted);
      font-weight: 900;
    }
    .check-list { display: grid; gap: 8px; margin-top: 14px; }
    .check-row {
      display: grid;
      grid-template-columns: 84px minmax(0, 1fr);
      gap: 10px;
      align-items: start;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 10px;
      background: var(--bg);
    }
    .pill {
      border-radius: 999px;
      padding: 4px 8px;
      font-size: 11px;
      line-height: 1;
      font-weight: 800;
      text-align: center;
      text-transform: uppercase;
    }
    .pill.ok { background: rgba(134, 239, 172, 0.14); color: var(--ok); }
    .pill.warning { background: var(--warning-soft); color: var(--warning); }
    .pill.error { background: rgba(248, 113, 113, 0.14); color: var(--danger); }
    .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--muted);
    }
    .dot.running { background: var(--accent); }
    .dot.completed { background: var(--ok); }
    .dot.failed { background: var(--danger); }
    .artifact {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 16px;
      align-items: center;
      min-height: 92px;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 14px;
      background: var(--bg);
    }
    .artifact strong,
    .item-row strong {
      display: block;
      color: var(--text);
      margin-bottom: 2px;
    }
    .item-list {
      display: grid;
      gap: 8px;
    }
    .review-list {
      display: grid;
      gap: 6px;
      margin-top: 12px;
    }
    .review-row {
      display: grid;
      grid-template-columns: 46px minmax(150px, 0.65fr) minmax(0, 1fr) auto;
      gap: 10px;
      align-items: center;
      min-height: 40px;
      padding: 8px 10px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: var(--bg);
    }
    .review-row strong {
      color: var(--text);
    }
    .item-row {
      display: grid;
      grid-template-columns: 44px minmax(0, 1fr) auto;
      gap: 12px;
      align-items: center;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 10px;
      background: var(--bg);
    }
    .item-token {
      width: 44px;
      height: 44px;
      border-radius: 8px;
      display: grid;
      place-items: center;
      background: var(--surface-2);
      color: var(--accent);
      font-size: 12px;
      font-weight: 900;
      overflow: hidden;
      text-transform: uppercase;
    }
    .empty-state {
      border: 1px dashed var(--line-strong);
      border-radius: 8px;
      padding: 16px;
      background: rgba(255, 255, 255, 0.02);
      color: var(--muted);
    }
    .source-tabs {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 12px;
    }
    .source-tab {
      min-height: 48px;
      justify-content: flex-start;
      background: transparent;
    }
    .source-tab.active {
      background: var(--accent-soft);
      border-color: rgba(94, 217, 207, 0.32);
    }
    .source-panel { display: none; }
    .source-panel.active { display: block; }
    .door43-grid {
      display: grid;
      grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
      gap: 12px;
      align-items: start;
    }
    pre {
      min-height: 360px;
      max-height: min(560px, calc(100vh - 260px));
      overflow: auto;
      margin: 0;
      padding: 14px;
      border-radius: 8px;
      background: #0a0a09;
      border: 1px solid var(--line);
      color: #e8e2d8;
      font: 12px/1.55 ui-monospace, "SFMono-Regular", Consolas, monospace;
      white-space: pre-wrap;
    }
    .fine-print {
      color: var(--subtle);
      font-size: 12px;
      font-weight: 700;
    }
    .asset-field {
      display: grid;
      grid-template-columns: 64px minmax(0, 1fr);
      gap: 12px;
      align-items: center;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 10px;
      background: var(--bg);
    }
    .asset-thumb,
    .review-thumb {
      border: 1px solid var(--line);
      border-radius: 8px;
      background:
        linear-gradient(45deg, rgba(255,255,255,0.045) 25%, transparent 25%),
        linear-gradient(-45deg, rgba(255,255,255,0.045) 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.045) 75%),
        linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.045) 75%);
      background-color: var(--surface-2);
      background-size: 14px 14px;
      background-position: 0 0, 0 7px, 7px -7px, -7px 0;
      display: grid;
      place-items: center;
      overflow: hidden;
    }
    .asset-thumb {
      width: 64px;
      height: 64px;
    }
    .review-thumb {
      width: 46px;
      height: 46px;
    }
    .asset-thumb img,
    .review-thumb img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }
    .asset-thumb.empty,
    .review-thumb.empty {
      background: var(--surface-2);
      color: var(--subtle);
      font-size: 11px;
      font-weight: 900;
    }
    .preview-fallback {
      color: var(--subtle);
      font-size: 11px;
      font-weight: 900;
    }
    .asset-body {
      min-width: 0;
      display: grid;
      gap: 7px;
    }
    .asset-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .asset-heading label {
      color: var(--text);
    }
    .asset-chip {
      border-radius: 999px;
      border: 1px solid var(--line);
      background: var(--surface-2);
      color: var(--subtle);
      padding: 2px 7px;
      font-size: 11px;
      font-weight: 900;
      white-space: nowrap;
    }
    .preview-grid {
      display: grid;
      grid-template-columns: minmax(260px, 0.9fr) minmax(0, 1.1fr);
      gap: 14px;
      align-items: stretch;
    }
    .phone-preview {
      min-height: 430px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: var(--bg);
      padding: 16px;
      display: grid;
      place-items: center;
    }
    .phone-shell {
      width: min(270px, 100%);
      aspect-ratio: 9 / 19.5;
      border-radius: 34px;
      border: 1px solid var(--line-strong);
      padding: 12px;
      background: #030304;
      box-shadow: inset 0 0 0 1px rgba(255,255,255,0.05);
    }
    .phone-screen {
      position: relative;
      width: 100%;
      height: 100%;
      border-radius: 26px;
      overflow: hidden;
      background: #121212;
    }
    .phone-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.72;
    }
    .phone-screen::after {
      content: "";
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.2);
      pointer-events: none;
    }
    .phone-status {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      z-index: 1;
      height: 34px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 18px;
      color: rgba(255,255,255,0.84);
      font-size: 10px;
      font-weight: 900;
    }
    .phone-status span:last-child {
      width: 32px;
      height: 10px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.62);
    }
    .phone-center {
      position: absolute;
      inset: 44px 20px 42px;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .phone-center-inner {
      width: 100%;
      display: grid;
      justify-items: center;
    }
    .phone-logo {
      width: 104px;
      height: 104px;
      border-radius: 24px;
      display: grid;
      place-items: center;
      background: rgba(255,255,255,0.12);
      border: 1px solid rgba(255,255,255,0.22);
      overflow: hidden;
      color: white;
      font-weight: 900;
      font-size: 26px;
      box-shadow: 0 16px 34px rgba(0,0,0,0.32);
    }
    .phone-logo img {
      width: 82%;
      height: 82%;
      object-fit: contain;
    }
    .phone-copy {
      width: 100%;
      margin-top: 18px;
      display: grid;
      gap: 5px;
      justify-items: center;
    }
    .phone-copy strong {
      color: white;
      font-size: 18px;
      line-height: 1.1;
    }
    .phone-copy span {
      color: rgba(255,255,255,0.72);
      font-size: 12px;
      font-weight: 800;
      max-width: 92%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .phone-home {
      position: absolute;
      left: 50%;
      bottom: 10px;
      z-index: 1;
      width: 86px;
      height: 4px;
      border-radius: 999px;
      transform: translateX(-50%);
      background: rgba(255,255,255,0.72);
    }
    .preview-stack {
      display: grid;
      gap: 12px;
    }
    .preview-card {
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 12px;
      background: var(--bg);
    }
    .preview-card h4 {
      margin: 0 0 10px;
      color: var(--text);
      font-size: 13px;
    }
    .launcher-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }
    .launcher-item {
      min-width: 0;
      display: grid;
      gap: 8px;
      justify-items: center;
      text-align: center;
    }
    .launcher-icon {
      width: 72px;
      height: 72px;
      border: 1px solid var(--line);
      display: grid;
      place-items: center;
      background: var(--surface-2);
      overflow: hidden;
      color: var(--subtle);
      font-size: 11px;
      font-weight: 900;
    }
    .launcher-icon.ios {
      border-radius: 18px;
    }
    .launcher-icon.android {
      border-radius: 999px;
    }
    .launcher-icon img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .launcher-icon img.full-icon {
      object-fit: cover;
    }
    .launcher-icon img.foreground-icon {
      width: 82%;
      height: 82%;
      object-fit: contain;
    }
    .launcher-icon.composite {
      position: relative;
    }
    .launcher-icon.composite::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: inherit;
      box-shadow: inset 0 0 0 1px rgba(255,255,255,0.16);
      pointer-events: none;
    }
    .launcher-item p {
      max-width: 100%;
      font-size: 11px;
      font-weight: 800;
      line-height: 1.2;
    }
    .splash-preview {
      position: relative;
      min-height: 150px;
      border: 1px solid var(--line);
      border-radius: 8px;
      overflow: hidden;
      background: #121212;
      display: grid;
      place-items: center;
    }
    .splash-preview > img.bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.76;
    }
    .splash-preview > img.logo {
      position: relative;
      z-index: 1;
      width: 88px;
      height: 88px;
      object-fit: contain;
      border-radius: 18px;
    }
    .splash-preview.has-bg::after {
      content: "";
      position: absolute;
      inset: 0;
      background: rgba(0,0,0,0.18);
      pointer-events: none;
    }
    .splash-preview.has-bg > img.logo,
    .splash-preview.has-bg .empty {
      z-index: 2;
    }
    .splash-preview .empty {
      position: relative;
      z-index: 1;
      color: var(--subtle);
      font-weight: 900;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .meta-tile {
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 10px;
      background: var(--surface);
    }
    .meta-tile span {
      color: var(--subtle);
      font-size: 11px;
      font-weight: 900;
      text-transform: uppercase;
    }
    .meta-tile strong {
      display: block;
      margin-top: 4px;
      color: var(--text);
      font-size: 13px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    @media (max-width: 1100px) {
      .panel-grid,
      .panel-grid.build,
      .app-layout,
      .door43-grid,
      .preview-grid { grid-template-columns: 1fr; }
      .activity-card {
        grid-column: auto;
        grid-row: auto;
      }
      .sticky-panel { position: static; }
    }
    @media (max-width: 900px) {
      .app-shell { grid-template-rows: auto minmax(0, 1fr); }
      .topbar { align-items: flex-start; flex-direction: column; padding: 16px; }
      .workspace { grid-template-columns: 1fr; }
      .sidebar {
        border-right: 0;
        border-bottom: 1px solid var(--line);
        flex-direction: row;
        overflow-x: auto;
      }
      .nav-button {
        width: auto;
        min-width: 150px;
      }
      .content { padding: 16px; }
      .pane-header {
        top: -16px;
        flex-direction: column;
        padding-top: 16px;
      }
      .form-grid { grid-template-columns: 1fr; }
      .field.full { grid-column: auto; }
      .input-pick { grid-template-columns: 1fr; }
      .artifact,
      .asset-field,
      .item-row,
      .review-row,
      .step-card { grid-template-columns: 1fr; }
      .launcher-grid,
      .meta-grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <main class="app-shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark">SR</div>
        <div class="brand-copy">
          <h1>Scripture Reader Producer</h1>
          <p id="workspaceMeta">Android APK workspace</p>
        </div>
      </div>
      <div class="topbar-actions">
        <div class="status-pill"><span id="jobDot" class="dot"></span><span id="jobStatus">Idle</span></div>
        <button class="ghost nav-jump" onclick="showActivity()">Activity</button>
        <button onclick="saveSetup()">Save Setup</button>
        <button class="primary nav-jump" onclick="setPane('build')">Build</button>
      </div>
    </header>

    <div class="workspace">
      <aside class="sidebar">
        <button class="nav-button active" data-pane="build" onclick="setPane('build')">
          <span>Build</span>
          <small id="navBuildMeta">Ready</small>
        </button>
        <button class="nav-button" data-pane="app" onclick="setPane('app')">
          <span>App</span>
          <small id="navAppMeta">Identity</small>
        </button>
        <button class="nav-button" data-pane="bibles" onclick="setPane('bibles')">
          <span>Bibles</span>
          <small id="navBibleMeta">0 selected</small>
        </button>
        <button class="nav-button" data-pane="recipes" onclick="setPane('recipes')">
          <span>Recipes</span>
          <small id="navRecipeMeta">0 saved</small>
        </button>
      </aside>

      <div class="content">
        <section id="pane-build" class="pane active">
          <div class="pane-header">
            <div class="pane-title">
              <h2>Build</h2>
              <p id="buildMeta">Android release APK</p>
            </div>
            <div class="actions">
              <button id="checkSetupButton" onclick="runPreflightChecks()">1. Check Setup</button>
              <button id="buildStepButton" class="primary" onclick="runBuildStep()" disabled>2. Build APK</button>
            </div>
          </div>

          <div class="panel-grid build">
            <section class="panel-card">
              <div class="section-title">
                <div>
                  <h3>Steps</h3>
                  <p id="apkMeta">Release artifact</p>
                </div>
                <span id="apkBadge" class="badge">No APK</span>
              </div>
              <div class="step-list">
                <div id="stepApp" class="step-card">
                  <div class="step-number">1</div>
                  <div><strong>App details</strong><p id="stepAppMeta">Name and icons</p></div>
                  <button onclick="setPane('app')">Edit</button>
                </div>
                <div id="stepBibles" class="step-card">
                  <div class="step-number">2</div>
                  <div><strong>Bibles</strong><p id="stepBiblesMeta">Bundled sources</p></div>
                  <button onclick="setPane('bibles')">Edit</button>
                </div>
                <div id="stepCheck" class="step-card">
                  <div class="step-number">3</div>
                  <div><strong>Check setup</strong><p id="stepCheckMeta">Run preflight before building</p></div>
                  <button id="stepCheckButton" onclick="runPreflightChecks()">Check</button>
                </div>
                <div id="stepBuild" class="step-card blocked">
                  <div class="step-number">4</div>
                  <div><strong>Build APK</strong><p id="stepBuildMeta">Enabled after checks pass</p></div>
                  <button id="stepBuildButton" class="primary" onclick="runBuildStep()" disabled>Build</button>
                </div>
              </div>
              <div id="apkInfo"></div>
            </section>

            <section class="panel-card">
              <div class="section-title">
                <div>
                  <h3>Preflight</h3>
                  <p id="preflightMeta">Build requirements</p>
                </div>
              </div>
              <div id="preflightSummary"><p>Not checked</p></div>
              <div id="preflightChecks" class="check-list"></div>
            </section>

            <section id="activityPanel" class="panel-card activity-card sticky-panel">
              <div class="section-title">
                <div>
                  <h3>Activity</h3>
                  <p id="logMeta">Latest build output</p>
                </div>
              </div>
              <pre id="log"></pre>
              <details class="advanced">
                <summary>Advanced actions</summary>
                <div class="actions">
                  <button onclick="runTask('applyAppConfig')">Apply App Config</button>
                  <button onclick="runTask('bundleBibles')">Prepare Bibles</button>
                  <button onclick="runTask('prebuildAndroidClean')">Regenerate Android</button>
                  <button onclick="runTask('typeCheck')">Type Check</button>
                  <button class="danger" onclick="runTask('clearBundledBibles')">Clear Generated Bibles</button>
                </div>
              </details>
            </section>
          </div>
        </section>

        <section id="pane-app" class="pane">
          <div class="pane-header">
            <div class="pane-title">
              <h2>App</h2>
              <p>Identity, package ids, and launcher assets</p>
            </div>
            <div class="actions">
              <button onclick="saveSetup()">Save Setup</button>
              <button class="primary" onclick="setPane('bibles')">Next: Bibles</button>
            </div>
          </div>

          <div class="app-layout">
            <div class="app-config-stack">
              <section class="panel-card">
                <div class="section-title">
                  <div>
                    <h3>Identity</h3>
                    <p>Names and ids</p>
                  </div>
                </div>
                <div class="form-grid single">
                  <div class="field"><label for="appName">Name</label><input id="appName" /></div>
                  <div class="field"><label for="androidPackage">Android package</label><input id="androidPackage" /></div>
                  <div class="field"><label for="iosBundleIdentifier">iOS bundle id</label><input id="iosBundleIdentifier" /></div>
                  <div class="field">
                    <label for="androidIconBackgroundColor">Icon background</label>
                    <div class="color-control">
                      <button id="androidIconBackgroundColorSwatch" class="color-swatch-button" title="Icon background" onclick="focusIconColorPicker()"></button>
                      <input id="androidIconBackgroundColor" placeholder="#121212" oninput="syncIconBackgroundFromText()" onchange="normalizeIconBackgroundText()" />
                    </div>
                    <div class="color-picker-panel">
                      <div id="iconColorPicker" class="color-picker-shell"></div>
                      <div class="color-value-row">
                        <div class="color-value"><span>Hex</span><strong id="iconColorHex">#121212</strong></div>
                        <div class="color-value"><span>RGB</span><strong id="iconColorRgb">18 18 18</strong></div>
                        <div class="color-value"><span>HSV</span><strong id="iconColorHsv">0 0 7</strong></div>
                      </div>
                    </div>
                    <div class="color-presets" aria-label="Icon background presets">
                      <button class="color-preset" style="background:#0050a1" title="#0050a1" onclick="setIconBackgroundColor('#0050a1')"></button>
                      <button class="color-preset" style="background:#121212" title="#121212" onclick="setIconBackgroundColor('#121212')"></button>
                      <button class="color-preset" style="background:#0f766e" title="#0f766e" onclick="setIconBackgroundColor('#0f766e')"></button>
                      <button class="color-preset" style="background:#7c2d12" title="#7c2d12" onclick="setIconBackgroundColor('#7c2d12')"></button>
                      <button class="color-preset" style="background:#f8fafc" title="#f8fafc" onclick="setIconBackgroundColor('#f8fafc')"></button>
                    </div>
                  </div>
                </div>
              </section>

              <section class="panel-card">
                <div class="section-title">
                  <div>
                    <h3>Icon Assets</h3>
                    <p>PNG source files</p>
                  </div>
                  <button class="desktop-only" onclick="pickIconFolder()">Scan Folder</button>
                </div>
                <div id="iconFolderReview"></div>
                <div id="icons" class="stack"></div>
              </section>
            </div>

            <section class="panel-card sticky-panel">
              <div class="section-title">
                <div>
                  <h3>Live Preview</h3>
                  <p>Launcher, splash, and startup surfaces</p>
                </div>
              </div>
              <div id="appPreview"></div>
            </section>
          </div>
        </section>

        <section id="pane-bibles" class="pane">
          <div class="pane-header">
            <div class="pane-title">
              <h2>Bibles</h2>
              <p id="bibleMeta">Bundled scripture sources</p>
            </div>
            <div class="actions">
              <button onclick="saveSetup()">Save Setup</button>
              <button class="primary" onclick="setPane('build')">Next: Check</button>
            </div>
          </div>

          <div class="panel-grid">
            <section class="panel-card sticky-panel">
              <div class="section-title">
                <div>
                  <h3>Selected Bibles</h3>
                  <p id="selectedBibleMeta">0 selected</p>
                </div>
                <button onclick="addBible()">Add Local</button>
              </div>
              <div id="bibles" class="stack"></div>
            </section>

            <section class="panel-card">
              <div class="section-title">
                <div>
                  <h3>Add Source</h3>
                  <p>Local file or Door43</p>
                </div>
              </div>
              <div class="source-tabs">
                <button id="sourceLocalTab" class="source-tab active" onclick="setBibleSource('local')">Local File</button>
                <button id="sourceDoor43Tab" class="source-tab" onclick="setBibleSource('door43')">Door43</button>
              </div>

              <div id="sourceLocal" class="source-panel active">
                <div class="empty-state">
                  <div class="actions">
                    <button class="primary" onclick="addBible()">Add Local Bible</button>
                    <span class="fine-print">ZIP, USFM, or SFM</span>
                  </div>
                </div>
              </div>

              <div id="sourceDoor43" class="source-panel">
                <div class="door43-grid">
                  <div class="stack">
                    <div class="field">
                      <label for="door43LangQuery">Language</label>
                      <div class="input-pick">
                        <input id="door43LangQuery" placeholder="Spanish, Sanuma, en..." />
                        <button onclick="searchDoor43Languages()">Search</button>
                      </div>
                    </div>
                    <div id="door43Languages" class="item-list"></div>
                  </div>
                  <div class="stack">
                    <div class="field">
                      <label for="door43ResourceQuery">Resource</label>
                      <div class="input-pick">
                        <input id="door43ResourceQuery" placeholder="ULT, UST, repository..." />
                        <button onclick="searchDoor43Resources()">Search</button>
                      </div>
                    </div>
                    <div id="door43Resources" class="item-list"></div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </section>

        <section id="pane-recipes" class="pane">
          <div class="pane-header">
            <div class="pane-title">
              <h2>Recipes</h2>
              <p>Saved producer setups</p>
            </div>
            <div class="actions">
              <button onclick="refreshRecipes()">Refresh</button>
              <button class="primary" onclick="saveRecipe()">Save Current</button>
            </div>
          </div>

          <div class="panel-grid single">
            <section class="panel-card">
              <div class="form-grid">
                <div class="field full">
                  <label for="recipeName">Recipe name</label>
                  <input id="recipeName" placeholder="Spanish Latin America APK" />
                </div>
              </div>
              <div id="recipes" class="item-list" style="margin-top: 14px;"></div>
            </section>
          </div>
        </section>
      </div>
    </div>
  </main>

  <script src="/vendor/iro.min.js"></script>
  <script>
    const iconFields = [
      ['iosLight', 'iOS light'],
      ['iosDark', 'iOS dark'],
      ['iosTinted', 'iOS tinted'],
      ['androidAdaptiveForeground', 'Android adaptive foreground'],
      ['androidMonochrome', 'Android monochrome'],
      ['splash', 'Splash icon'],
      ['splashBackground', 'Startup background']
    ];
    const iconLabels = Object.fromEntries(iconFields);

    let state = {};
    let bibles = [];
    let icons = {};
    let door43 = { languages: [], selectedLanguage: null, resources: [], busy: false };
    let preflight = null;
    let recipes = [];
    let activePane = 'build';
    let activeBibleSource = 'local';
    let iconFolderReview = null;
    let iconBackgroundPicker = null;
    let syncingIconBackground = false;
    const desktopBridge = window.producerDesktop || null;

    if (desktopBridge?.isDesktop) {
      document.body.classList.add('desktop');
    }

    function el(id) { return document.getElementById(id); }
    function esc(value) {
      return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }

    async function api(path, options) {
      const response = await fetch(path, {
        headers: { 'content-type': 'application/json' },
        ...options
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Request failed');
      return payload;
    }

    function setPane(name) {
      activePane = name;
      document.querySelectorAll('.pane').forEach((pane) => {
        pane.classList.toggle('active', pane.id === 'pane-' + name);
      });
      document.querySelectorAll('.nav-button').forEach((button) => {
        button.classList.toggle('active', button.dataset.pane === name);
      });
    }

    function showActivity() {
      setPane('build');
      requestAnimationFrame(() => {
        el('activityPanel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }

    function setBibleSource(name) {
      activeBibleSource = name;
      el('sourceLocal').classList.toggle('active', name === 'local');
      el('sourceDoor43').classList.toggle('active', name === 'door43');
      el('sourceLocalTab').classList.toggle('active', name === 'local');
      el('sourceDoor43Tab').classList.toggle('active', name === 'door43');
    }

    function configuredBibleCount() {
      return bibles.filter((item) => item.id || item.source || item.label).length;
    }

    function fileName(value) {
      return String(value || '').split(/[\\\\/]/).pop() || '';
    }

    function token(value, fallback = 'BR') {
      return String(value || fallback).trim().slice(0, 3).toUpperCase();
    }

    function safeHexColor(value, fallback = '#121212') {
      const raw = String(value || '').trim();
      return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : fallback;
    }

    function normalizeHexInput(value) {
      const raw = String(value || '').trim();
      if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toLowerCase();
      if (/^[0-9a-fA-F]{6}$/.test(raw)) return '#' + raw.toLowerCase();
      return null;
    }

    function setIconBackgroundColor(value, options = {}) {
      const color = normalizeHexInput(value) || '#121212';
      const text = el('androidIconBackgroundColor');
      const swatch = el('androidIconBackgroundColorSwatch');
      if (text) text.value = color;
      if (swatch) swatch.style.background = color;
      if (el('iconColorHex')) el('iconColorHex').textContent = color;
      updateColorReadouts(color);
      if (iconBackgroundPicker && !syncingIconBackground && iconBackgroundPicker.color.hexString.toLowerCase() !== color) {
        syncingIconBackground = true;
        iconBackgroundPicker.color.hexString = color;
        syncingIconBackground = false;
      }
      if (options.mark !== false) {
        markSetupChanged();
      }
      renderAppPreview();
    }

    function syncIconBackgroundFromText() {
      const color = normalizeHexInput(el('androidIconBackgroundColor')?.value);
      if (color && iconBackgroundPicker && iconBackgroundPicker.color.hexString.toLowerCase() !== color) {
        syncingIconBackground = true;
        iconBackgroundPicker.color.hexString = color;
        syncingIconBackground = false;
      }
      if (color) {
        const swatch = el('androidIconBackgroundColorSwatch');
        if (swatch) swatch.style.background = color;
        updateColorReadouts(color);
      }
      markSetupChanged();
      renderAppPreview();
    }

    function normalizeIconBackgroundText() {
      const color = normalizeHexInput(el('androidIconBackgroundColor')?.value) || '#121212';
      setIconBackgroundColor(color, { mark: false });
    }

    function updateColorReadouts(hex) {
      const color = normalizeHexInput(hex) || '#121212';
      const int = Number.parseInt(color.slice(1), 16);
      const r = (int >> 16) & 255;
      const g = (int >> 8) & 255;
      const b = int & 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      let h = 0;
      if (delta !== 0) {
        if (max === r) h = ((g - b) / delta) % 6;
        else if (max === g) h = (b - r) / delta + 2;
        else h = (r - g) / delta + 4;
        h = Math.round(h * 60);
        if (h < 0) h += 360;
      }
      const s = max === 0 ? 0 : Math.round((delta / max) * 100);
      const v = Math.round((max / 255) * 100);
      if (el('iconColorHex')) el('iconColorHex').textContent = color;
      if (el('iconColorRgb')) el('iconColorRgb').textContent = r + ' ' + g + ' ' + b;
      if (el('iconColorHsv')) el('iconColorHsv').textContent = h + ' ' + s + ' ' + v;
    }

    function initIconColorPicker() {
      if (iconBackgroundPicker || !window.iro || !el('iconColorPicker')) return;
      const color = safeHexColor(el('androidIconBackgroundColor')?.value, '#121212');
      iconBackgroundPicker = new iro.ColorPicker('#iconColorPicker', {
        width: 210,
        color,
        borderWidth: 1,
        borderColor: '#3f3f46',
        layout: [
          { component: iro.ui.Wheel },
          { component: iro.ui.Slider, options: { sliderType: 'value' } },
          { component: iro.ui.Slider, options: { sliderType: 'saturation' } },
        ],
      });
      iconBackgroundPicker.on('color:change', (colorState) => {
        if (syncingIconBackground) return;
        setIconBackgroundColor(colorState.hexString);
      });
      setIconBackgroundColor(color);
    }

    function focusIconColorPicker() {
      initIconColorPicker();
      el('iconColorPicker')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function isPreviewableImage(value) {
      return /\\.(png|jpe?g|webp)$/i.test(fileName(value));
    }

    function previewSrc(value) {
      const raw = String(value || '').trim();
      if (!raw || !isPreviewableImage(raw)) return '';
      return '/preview/image?path=' + encodeURIComponent(raw);
    }

    function imageHtml(value, alt, className = '') {
      const src = previewSrc(value);
      if (!src) return '';
      return '<img' + (className ? ' class="' + esc(className) + '"' : '') + ' src="' + esc(src) + '" alt="' + esc(alt) + '" data-fallback="' + esc(token(alt, 'IMG')) + '" loading="lazy" onerror="previewImageError(this)" />';
    }

    function layeredIconHtml(value, alt, className = '') {
      const src = previewSrc(value);
      if (!src) return '';
      return '<img' + (className ? ' class="' + esc(className) + '"' : '') + ' src="' + esc(src) + '" alt="' + esc(alt) + '" data-fallback="' + esc(token(alt, 'IMG')) + '" loading="lazy" onerror="previewImageError(this)" />';
    }

    function previewImageError(img) {
      const fallback = document.createElement('span');
      fallback.className = 'preview-fallback';
      fallback.textContent = img.getAttribute('data-fallback') || 'IMG';
      img.replaceWith(fallback);
    }

    function thumbHtml(value, label, className) {
      const img = imageHtml(value, label);
      return '<div class="' + className + (img ? '' : ' empty') + '">' + (img || '<span>' + esc(token(label, 'IMG')) + '</span>') + '</div>';
    }

    function assetKindLabel(key) {
      if (key === 'splashBackground') return 'startup';
      if (key === 'splash') return 'splash';
      if (key.startsWith('android')) return 'android';
      if (key.startsWith('ios')) return 'ios';
      return 'asset';
    }

    function taskLabel(task) {
      const labels = {
        applyAppConfig: 'Apply app config',
        bundleBibles: 'Prepare Bibles',
        clearBundledBibles: 'Clear generated Bibles',
        prebuildAndroidClean: 'Regenerate Android',
        buildAndroidApk: 'Build APK',
        buildAndroidApkClean: 'Build from scratch',
        typeCheck: 'Type check'
      };
      return labels[task] || task || 'Idle';
    }

    function appConfigPayload() {
      return {
        name: el('appName').value,
        androidPackage: el('androidPackage').value,
        iosBundleIdentifier: el('iosBundleIdentifier').value,
        androidIconBackgroundColor: normalizeHexInput(el('androidIconBackgroundColor').value) || '#121212',
        icons
      };
    }

    function bundledBiblesPayload() {
      return {
        bibles: bibles
          .map(item => ({
            id: item.id?.trim(),
            source: item.source?.trim(),
            label: item.label?.trim(),
            languageGuess: {
              code: item.languageGuess?.code?.trim(),
              name: item.languageGuess?.name?.trim()
            }
          }))
          .filter(item => item.id || item.source)
      };
    }

    function setClass(id, className, enabled) {
      const node = el(id);
      if (node) node.classList.toggle(className, enabled);
    }

    function setDisabled(id, disabled) {
      const node = el(id);
      if (node) node.disabled = disabled;
    }

    function markSetupChanged() {
      if (preflight) {
        preflight = null;
        renderPreflight();
      }
      renderStepState();
    }

    function renderStepState() {
      const running = state.activeJob?.status === 'running';
      const appReady = Boolean(el('appName')?.value?.trim() && el('androidPackage')?.value?.trim());
      const bibleCount = configuredBibleCount();
      const checked = preflight?.ok === true;
      const blocked = preflight && !preflight.ok;

      setClass('stepApp', 'ready', appReady);
      setClass('stepBibles', 'ready', true);
      setClass('stepCheck', 'ready', checked);
      setClass('stepCheck', 'blocked', Boolean(blocked));
      setClass('stepBuild', 'ready', checked);
      setClass('stepBuild', 'blocked', !checked);

      el('stepAppMeta').textContent = appReady ? 'Ready' : 'Name or Android package missing';
      el('stepBiblesMeta').textContent = bibleCount === 0 ? 'Optional - app will open load screen' : bibleCount + ' bundled source' + (bibleCount === 1 ? '' : 's');
      el('stepCheckMeta').textContent = checked ? 'Checks passed' : blocked ? 'Fix preflight issues' : 'Run checks before building';
      el('stepBuildMeta').textContent = checked ? 'Ready to build' : 'Enabled after checks pass';

      setDisabled('checkSetupButton', running);
      setDisabled('stepCheckButton', running);
      setDisabled('buildStepButton', running || !checked);
      setDisabled('stepBuildButton', running || !checked);
    }

    function renderShellState() {
      const bibleCount = configuredBibleCount();
      const recipeCount = recipes.length;
      const apk = state.apk || {};
      const job = state.activeJob || state.lastJob;
      const status = state.activeJob?.status === 'running' ? 'Running' : apk.exists ? 'Ready' : 'Setup';
      el('navBuildMeta').textContent = status;
      el('navAppMeta').textContent = state.appConfig?.name || 'Identity';
      el('navBibleMeta').textContent = bibleCount === 1 ? '1 selected' : bibleCount + ' selected';
      el('navRecipeMeta').textContent = recipeCount === 1 ? '1 saved' : recipeCount + ' saved';
      el('selectedBibleMeta').textContent = bibleCount === 1 ? '1 selected' : bibleCount + ' selected';
      el('bibleMeta').textContent = bibleCount === 0 ? 'No bundled Bibles selected' : bibleCount + ' bundled source' + (bibleCount === 1 ? '' : 's');
      el('workspaceMeta').textContent = desktopBridge?.isDesktop ? 'Desktop producer' : 'Browser producer';
      el('buildMeta').textContent = job ? taskLabel(job.task) : 'Android release APK';
      el('apkBadge').textContent = apk.exists ? 'APK ready' : 'No APK';
      el('apkMeta').textContent = apk.exists ? apk.sizeMb + ' MB' : 'Release artifact';
      renderStepState();
    }

    function renderIcons() {
      el('icons').innerHTML = iconFields.map(([key, label]) => \`
        <div class="asset-field">
          \${thumbHtml(icons[key], label, 'asset-thumb')}
          <div class="asset-body">
            <div class="asset-heading">
              <label>\${label}</label>
              <span class="asset-chip">\${assetKindLabel(key)}</span>
            </div>
            <div class="input-pick">
              <input value="\${esc(icons[key] || '')}" oninput="icons['\${key}'] = this.value; renderAppPreview()" onchange="renderIcons()" placeholder="\${key === 'splashBackground' ? 'C:/path/to/startup-background.png' : 'C:/path/to/icon.png'}" />
              <button class="desktop-only" onclick="pickIconSource('\${key}')">Browse</button>
            </div>
          </div>
        </div>
      \`).join('');
      renderIconFolderReview();
      renderAppPreview();
    }

    function renderIconFolderReview() {
      const target = el('iconFolderReview');
      if (!iconFolderReview) {
        target.innerHTML = '';
        return;
      }

      const matched = iconFolderReview.review.filter((row) => row.status === 'matched').length;
      target.innerHTML = \`
        <div class="empty-state" style="margin-bottom: 12px;">
          <strong>\${matched} of \${iconFolderReview.review.length} icon slots matched</strong>
          <p>\${esc(iconFolderReview.folderPath)} - \${iconFolderReview.pngCount} PNG file(s)</p>
        </div>
        <div class="review-list">
          \${iconFolderReview.review.map((row) => \`
            <div class="review-row">
              \${thumbHtml(row.path, iconLabels[row.key] || row.key, 'review-thumb')}
              <strong>\${esc(iconLabels[row.key] || row.key)}</strong>
              <p>\${row.fileName ? esc(row.fileName) : 'No matching PNG found'}</p>
              <span class="pill \${row.status === 'matched' ? 'ok' : 'warning'}">\${row.status}</span>
            </div>
          \`).join('')}
        </div>
      \`;
    }

    function renderRecipes() {
      el('recipes').innerHTML = recipes.length
        ? recipes.map((recipe) => \`
          <div class="item-row">
            <div class="item-token">\${esc(token(recipe.name || recipe.id, 'RC'))}</div>
            <div>
              <strong>\${esc(recipe.name || recipe.id)}</strong>
              <p>\${esc(recipe.appName || '')}\${recipe.androidPackage ? ' - ' + esc(recipe.androidPackage) : ''}</p>
              <p class="fine-print">\${recipe.bibleCount || 0} Bible(s)\${recipe.updatedAt ? ' - ' + new Date(recipe.updatedAt).toLocaleString() : ''}</p>
            </div>
            <div class="actions end">
              <button onclick="loadRecipe('\${esc(recipe.id)}')">Load</button>
              <button class="danger" onclick="deleteRecipe('\${esc(recipe.id)}')">Delete</button>
            </div>
          </div>
        \`).join('')
        : '<div class="empty-state"><strong>No recipes saved</strong><p>Save the current setup when it is ready to reuse.</p></div>';
      renderShellState();
      renderAppPreview();
    }

    function renderAppPreview() {
      const target = el('appPreview');
      if (!target) return;

      const appName = el('appName')?.value?.trim() || 'Scripture Reader';
      const androidPackage = el('androidPackage')?.value?.trim() || 'org.example.reader';
      const iconBg = safeHexColor(el('androidIconBackgroundColor')?.value, '#121212');
      const iosIcon = icons.iosLight || icons.iosDark || icons.androidAdaptiveForeground || icons.splash;
      const androidIcon = icons.androidAdaptiveForeground || icons.iosLight || icons.splash;
      const splashIcon = icons.splash || icons.iosLight || icons.androidAdaptiveForeground;
      const startupBg = icons.splashBackground;
      const bibleCount = configuredBibleCount();
      const firstBible = bibles.find((item) => item.id || item.label || item.source);
      const bibleLabel = firstBible ? firstBible.label || firstBible.id || fileName(firstBible.source) : 'None selected';
      const startupLabel = startupBg ? fileName(startupBg) : 'Plain color';

      const phoneBg = layeredIconHtml(startupBg, 'Startup background', 'phone-bg');
      const phoneLogo = layeredIconHtml(splashIcon, 'Splash logo');
      const splashBg = layeredIconHtml(startupBg, 'Startup background', 'bg');
      const splashLogo = layeredIconHtml(splashIcon, 'Splash logo', 'logo');
      const iosIconImg = layeredIconHtml(iosIcon, 'iOS icon', 'full-icon');
      const androidIconImg = layeredIconHtml(androidIcon, 'Android adaptive foreground', 'foreground-icon');
      const tintedIconImg = layeredIconHtml(icons.iosTinted || icons.androidMonochrome || iosIcon, 'Tinted icon', 'foreground-icon');
      const splashPreviewClass = startupBg ? 'splash-preview has-bg' : 'splash-preview';

      target.innerHTML =
        '<div class="preview-grid">' +
          '<div class="phone-preview">' +
            '<div class="phone-shell">' +
              '<div class="phone-screen" style="background:' + esc(iconBg) + '">' +
                phoneBg +
                '<div class="phone-status"><span>9:41</span><span></span></div>' +
                '<div class="phone-center">' +
                  '<div class="phone-center-inner">' +
                    '<div class="phone-logo">' + (phoneLogo || esc(token(appName, 'SR'))) + '</div>' +
                    '<div class="phone-copy"><strong>' + esc(appName) + '</strong><span>' + esc(bibleLabel) + '</span></div>' +
                  '</div>' +
                '</div>' +
                '<div class="phone-home"></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="preview-stack">' +
            '<div class="preview-card">' +
              '<h4>Launcher icons</h4>' +
              '<div class="launcher-grid">' +
                '<div class="launcher-item"><div class="launcher-icon ios composite">' + (iosIconImg || esc(token(appName, 'IOS'))) + '</div><p>iOS light</p></div>' +
                '<div class="launcher-item"><div class="launcher-icon android composite" style="background:' + esc(iconBg) + '">' + (androidIconImg || esc(token(appName, 'AND'))) + '</div><p>Android adaptive</p></div>' +
                '<div class="launcher-item"><div class="launcher-icon android composite" style="background:' + esc(iconBg) + '">' + (tintedIconImg || esc(token(appName, 'TNT'))) + '</div><p>Monochrome</p></div>' +
              '</div>' +
            '</div>' +
            '<div class="preview-card">' +
              '<h4>Splash and startup</h4>' +
              '<div class="' + splashPreviewClass + '" style="background:' + esc(iconBg) + '">' +
                splashBg +
                (splashLogo || '<span class="empty">' + esc(token(appName, 'SR')) + '</span>') +
              '</div>' +
            '</div>' +
            '<div class="preview-card">' +
              '<h4>Build metadata</h4>' +
              '<div class="meta-grid">' +
                '<div class="meta-tile"><span>Name</span><strong>' + esc(appName) + '</strong></div>' +
                '<div class="meta-tile"><span>Android id</span><strong>' + esc(androidPackage) + '</strong></div>' +
                '<div class="meta-tile"><span>Bibles</span><strong>' + esc(String(bibleCount)) + '</strong></div>' +
                '<div class="meta-tile"><span>Startup</span><strong>' + esc(startupLabel) + '</strong></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
    }

    function renderBibles() {
      if (bibles.length === 0) {
        el('bibles').innerHTML = '<div class="empty-state"><strong>No bundled Bibles</strong><p>Add a local file or choose a Door43 resource.</p></div>';
        renderShellState();
        renderAppPreview();
        return;
      }

      el('bibles').innerHTML = bibles.map((item, index) => \`
        <div class="config-card">
          <div class="item-row" style="padding: 0; border: 0; background: transparent;">
            <div class="item-token">\${esc(token(item.languageGuess?.code || item.id || fileName(item.source), 'BB'))}</div>
            <div>
              <strong>\${esc(item.label || fileName(item.source) || item.id || 'Bible source')}</strong>
              <p>\${esc(item.languageGuess?.name || item.languageGuess?.code || 'Language')}</p>
            </div>
            <button class="danger" onclick="removeBible(\${index})">Remove</button>
          </div>
          <div class="form-grid">
            <div class="field"><label>ID</label><input placeholder="id" value="\${esc(item.id)}" oninput="bibles[\${index}].id = this.value" /></div>
            <div class="field"><label>Label</label><input placeholder="label" value="\${esc(item.label)}" oninput="bibles[\${index}].label = this.value" /></div>
            <div class="field full">
              <label>Source</label>
              <div class="input-pick">
                <input placeholder="C:/path/to/bible.zip or .usfm" value="\${esc(item.source)}" oninput="bibles[\${index}].source = this.value" />
                <button class="desktop-only" onclick="pickBibleSource(\${index})">Browse</button>
              </div>
            </div>
            <div class="field"><label>Language code</label><input placeholder="xsu" value="\${esc(item.languageGuess?.code)}" oninput="bibles[\${index}].languageGuess = { ...(bibles[\${index}].languageGuess || {}), code: this.value }" /></div>
            <div class="field"><label>Language name</label><input placeholder="Sanuma" value="\${esc(item.languageGuess?.name)}" oninput="bibles[\${index}].languageGuess = { ...(bibles[\${index}].languageGuess || {}), name: this.value }" /></div>
          </div>
        </div>
      \`).join('');
      renderShellState();
      renderAppPreview();
    }

    function renderDoor43() {
      const selected = door43.selectedLanguage;
      el('door43Languages').innerHTML = door43.languages.length
        ? \`<span class="badge">Source: \${esc(door43.source || 'network')}</span>\` + door43.languages.map((lang, index) => \`
          <div class="item-row">
            <div class="item-token">\${esc(lang.lc)}</div>
            <div>
              <strong>\${esc(lang.ln)}</strong>
              <p>\${esc(lang.ang || lang.lc)}</p>
            </div>
            <button onclick="selectDoor43Language(\${index})">\${selected?.lc === lang.lc ? 'Selected' : 'Select'}</button>
          </div>
        \`).join('')
        : '<div class="empty-state"><strong>No language selected</strong><p>Search by language name or code.</p></div>';

      el('door43Resources').innerHTML = selected
        ? door43.resources.length
          ? door43.resources.map((resource, index) => \`
            <div class="item-row">
              <div class="item-token">\${esc(token(resource.title || resource.name, 'R'))}</div>
              <div>
                <strong>\${esc(resource.title)}</strong>
                <p>\${esc(resource.repositoryLabel || resource.name || '')}</p>
              </div>
              <button onclick="addDoor43Resource(\${index})">Add</button>
            </div>
          \`).join('')
          : \`<div class="empty-state"><strong>\${esc(selected.ln)}</strong><p>Search resources for this language.</p></div>\`
        : '<div class="empty-state"><strong>No language selected</strong><p>Select a language first.</p></div>';
    }

    function renderApk() {
      const apk = state.apk || {};
      el('apkInfo').innerHTML = apk.exists
        ? \`<div class="artifact"><div><strong>app-release.apk</strong><p>\${apk.sizeMb} MB - \${new Date(apk.updatedAt).toLocaleString()}</p><p class="fine-print">\${esc(apk.path || '')}</p></div><div class="actions end"><a class="button browser-only" href="/download/apk">Download</a><button class="desktop-only" onclick="saveApkAs()">Save As</button><button class="desktop-only" onclick="showApkInFolder()">Show Folder</button></div></div>\`
        : '<div class="empty-state"><strong>No APK yet</strong><p>Build from scratch after app, Bible, and icon settings are ready.</p></div>';
      renderShellState();
    }

    function renderJob() {
      const job = state.activeJob || state.lastJob;
      const status = job?.status || 'idle';
      el('jobDot').className = \`dot \${status}\`;
      el('jobStatus').textContent = job ? \`\${taskLabel(job.task)}: \${status}\` : 'Idle';
      el('logMeta').textContent = job ? \`\${taskLabel(job.task)} - \${status}\` : 'Latest build output';
      el('log').textContent = job?.log || '';
      el('log').scrollTop = el('log').scrollHeight;
      document.querySelectorAll('button:not(.nav-button):not(.source-tab):not(.nav-jump)').forEach(button => {
        button.disabled = state.activeJob?.status === 'running';
      });
      renderShellState();
    }

    function renderPreflight() {
      if (!preflight) {
        el('preflightSummary').innerHTML = '<p>Not checked</p>';
        el('preflightChecks').innerHTML = '';
        el('preflightMeta').textContent = 'Build requirements';
        return;
      }

      const summary = preflight.summary || { errors: 0, warnings: 0, checks: 0 };
      el('preflightMeta').textContent = preflight.ok ? 'Ready' : 'Needs attention';
      el('preflightSummary').innerHTML = preflight.ok
        ? \`<strong>Ready to build</strong><p>\${summary.checks} checks - \${summary.warnings} warning(s)</p>\`
        : \`<strong>Blocked</strong><p>\${summary.errors} error(s) - \${summary.warnings} warning(s)</p>\`;
      el('preflightChecks').innerHTML = (preflight.checks || []).map(check => \`
        <div class="check-row">
          <span class="pill \${esc(check.status)}">\${esc(check.status)}</span>
          <div>
            <strong>\${esc(check.label)}</strong>
            <p>\${esc(check.message)}</p>
          </div>
        </div>
      \`).join('');
    }

    function addBible() {
      bibles.push({ id: '', source: '', label: '', languageGuess: { code: '', name: '' } });
      setPane('bibles');
      setBibleSource('local');
      markSetupChanged();
      renderBibles();
    }

    function removeBible(index) {
      bibles.splice(index, 1);
      markSetupChanged();
      renderBibles();
    }

    async function pickIconSource(key) {
      if (!desktopBridge) return;
      const filePath = await desktopBridge.pickFile({ kind: 'icon', title: 'Choose PNG icon' });
      if (!filePath) return;
      icons[key] = filePath;
      iconFolderReview = null;
      markSetupChanged();
      renderIcons();
    }

    async function pickIconFolder() {
      if (!desktopBridge) return;
      const folderPath = await desktopBridge.pickDirectory({ title: 'Choose icon folder' });
      if (!folderPath) return;
      const result = await api('/api/icons/scan-folder', {
        method: 'POST',
        body: JSON.stringify({ folderPath })
      });
      icons = { ...icons, ...(result.matches || {}) };
      iconFolderReview = result;
      markSetupChanged();
      renderIcons();
    }

    async function pickBibleSource(index) {
      if (!desktopBridge) return;
      const filePath = await desktopBridge.pickFile({ kind: 'bible', title: 'Choose Bible file' });
      if (!filePath) return;
      bibles[index].source = filePath;
      if (!bibles[index].id) {
        bibles[index].id = filePath.split(/[\\\\/]/).pop()?.replace(/\\.(zip|usfm|sfm)$/i, '') || '';
      }
      markSetupChanged();
      renderBibles();
    }

    async function saveApkAs() {
      if (!desktopBridge || !state.apk?.path) return;
      const savedPath = await desktopBridge.saveApk(state.apk.path);
      if (savedPath) alert('APK saved to ' + savedPath);
    }

    async function showApkInFolder() {
      if (!desktopBridge || !state.apk?.path) return;
      await desktopBridge.showItemInFolder(state.apk.path);
    }

    async function saveSetup(options = {}) {
      const refreshAfter = options.refresh !== false;
      await api('/api/app-config', {
        method: 'POST',
        body: JSON.stringify(appConfigPayload())
      });
      await api('/api/bundled-bibles', { method: 'POST', body: JSON.stringify(bundledBiblesPayload()) });
      if (refreshAfter) await refresh();
    }

    async function saveAppConfig() {
      await api('/api/app-config', {
        method: 'POST',
        body: JSON.stringify(appConfigPayload())
      });
      await refresh();
    }

    async function saveBibles() {
      await api('/api/bundled-bibles', { method: 'POST', body: JSON.stringify(bundledBiblesPayload()) });
      await refresh();
    }

    async function refreshRecipes() {
      const payload = await api('/api/recipes');
      recipes = payload.recipes || [];
      renderRecipes();
    }

    async function saveRecipe() {
      await saveSetup({ refresh: false });
      const name = el('recipeName').value || el('appName').value || 'Scripture Reader';
      const payload = await api('/api/recipes/save', {
        method: 'POST',
        body: JSON.stringify({ name })
      });
      recipes = payload.recipes || [];
      renderRecipes();
    }

    async function loadRecipe(id) {
      const payload = await api('/api/recipes/load', {
        method: 'POST',
        body: JSON.stringify({ id })
      });
      state.appConfig = payload.appConfig;
      state.bundledBibles = payload.bundledBibles;
      recipes = payload.recipes || [];
      state.recipes = recipes;
      preflight = null;
      applyStateToForms();
    }

    async function deleteRecipe(id) {
      const payload = await api('/api/recipes/delete', {
        method: 'POST',
        body: JSON.stringify({ id })
      });
      recipes = payload.recipes || [];
      renderRecipes();
    }

    async function searchDoor43Languages() {
      const q = el('door43LangQuery').value;
      const payload = await api('/api/door43/languages?q=' + encodeURIComponent(q));
      door43.languages = payload.languages || [];
      door43.source = payload.source || 'network';
      if (!door43.languages.some(lang => lang.lc === door43.selectedLanguage?.lc)) {
        door43.selectedLanguage = null;
        door43.resources = [];
      }
      renderDoor43();
    }

    function selectDoor43Language(index) {
      door43.selectedLanguage = door43.languages[index];
      door43.resources = [];
      renderDoor43();
    }

    async function searchDoor43Resources() {
      if (!door43.selectedLanguage) {
        alert('Select a Door43 language first.');
        return;
      }
      const language = encodeURIComponent(door43.selectedLanguage.lc);
      const q = encodeURIComponent(el('door43ResourceQuery').value);
      const payload = await api('/api/door43/resources?language=' + language + '&q=' + q);
      door43.resources = payload.resources || [];
      renderDoor43();
    }

    async function addDoor43Resource(index) {
      if (!door43.selectedLanguage) return;
      const payload = await api('/api/door43/add', {
        method: 'POST',
        body: JSON.stringify({
          language: door43.selectedLanguage,
          resource: door43.resources[index]
        })
      });
      state.bundledBibles = payload.bundledBibles;
      bibles = payload.bundledBibles.bibles || [];
      markSetupChanged();
      renderBibles();
      renderDoor43();
    }

    async function runTask(task) {
      showActivity();
      await saveSetup({ refresh: false });
      await api('/api/run', { method: 'POST', body: JSON.stringify({ task }) });
      await refresh();
    }

    async function runBuildStep() {
      if (preflight?.ok !== true) {
        await runPreflightChecks();
      }
      if (preflight?.ok === true) {
        await runTask('buildAndroidApkClean');
      }
    }

    async function runPreflightChecks() {
      await saveSetup({ refresh: false });
      preflight = await api('/api/preflight');
      renderPreflight();
      renderStepState();
    }

    function applyStateToForms() {
      const appConfig = state.appConfig || {};
      icons = appConfig.icons || {};
      recipes = state.recipes || recipes || [];
      bibles = (state.bundledBibles?.bibles || []).map(item => ({
        ...item,
        languageGuess: item.languageGuess || { code: '', name: '' }
      }));
      el('appName').value = appConfig.name || '';
      el('androidPackage').value = appConfig.androidPackage || '';
      el('iosBundleIdentifier').value = appConfig.iosBundleIdentifier || '';
      const iconBackgroundColor = normalizeHexInput(appConfig.androidIconBackgroundColor) || '#121212';
      el('androidIconBackgroundColor').value = iconBackgroundColor;
      initIconColorPicker();
      setIconBackgroundColor(iconBackgroundColor, { mark: false });
      renderIcons();
      renderRecipes();
      renderBibles();
      renderDoor43();
      renderApk();
      renderJob();
      renderPreflight();
      setPane(activePane);
      setBibleSource(activeBibleSource);
      renderShellState();
    }

    document.addEventListener('input', (event) => {
      if (event.target?.closest?.('#pane-app, #pane-bibles')) {
        markSetupChanged();
      }
      if (event.target?.closest?.('#pane-app')) {
        renderAppPreview();
      }
    });

    async function refresh() {
      state = await api('/api/state');
      applyStateToForms();
    }

    refresh();
    setInterval(async () => {
      const previousLog = el('log').textContent;
      state = await api('/api/state');
      renderApk();
      renderJob();
      if (el('log').textContent !== previousLog) {
        el('log').scrollTop = el('log').scrollHeight;
      }
    }, 1500);
  </script>
</body>
</html>`;
}

async function handle(req, res) {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/') {
      sendText(res, 200, html(), 'text/html; charset=utf-8');
      return;
    }

    await handleApi(req, res, url);
  } catch (error) {
    sendJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
  }
}

function run() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  fs.mkdirSync(builderDir, { recursive: true });
  const server = http.createServer((req, res) => {
    void handle(req, res);
  });

  server.listen(args.port, args.host, () => {
    console.log(`Producer dashboard: http://${args.host}:${args.port}`);
  });

  const shutdown = () => {
    stopActiveJobChild();
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 1000).unref();
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

try {
  run();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
