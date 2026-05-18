#!/usr/bin/env node
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const defaultConfigPath = path.join(projectRoot, 'builder', 'bundled-bibles.json');
const assetsDir = path.join(projectRoot, 'assets', 'bundled-bibles');
const generatedPath = path.join(projectRoot, 'src', 'generated', 'bundledBibles.ts');
const assetManifestPath = path.join(assetsDir, 'manifest.json');
const supportedExtensions = new Set(['.zip', '.usfm', '.sfm']);

function printHelp() {
  console.log(`
Usage:
  node ./scripts/bundle-bibles.cjs
  node ./scripts/bundle-bibles.cjs --config ./builder/bundled-bibles.json
  node ./scripts/bundle-bibles.cjs --clear

Config shape:
  {
    "bibles": [
      {
        "id": "xsu-tji",
        "source": "C:/path/to/bible.zip",
        "label": "Display label",
        "languageGuess": { "code": "xsu", "name": "Sanuma" }
      }
    ]
  }

The script copies files into assets/bundled-bibles and regenerates
src/generated/bundledBibles.ts with static require() calls for Metro.
`.trim());
}

function parseArgs(rawArgs) {
  const args = {
    configPath: defaultConfigPath,
    clear: false,
    help: false,
  };

  for (let index = 0; index < rawArgs.length; index += 1) {
    const arg = rawArgs[index];
    if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else if (arg === '--clear') {
      args.clear = true;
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

function ensureDirs() {
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.mkdirSync(path.dirname(generatedPath), { recursive: true });
}

function toPosix(value) {
  return value.replace(/\\/g, '/');
}

function safeId(value) {
  const id = String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
  return id.replace(/^-+|-+$/g, '');
}

function readConfig(configPath) {
  if (!fs.existsSync(configPath)) {
    return { bibles: [] };
  }

  const raw = fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.bibles)) {
    throw new Error(`Bundled Bible config must contain a "bibles" array: ${configPath}`);
  }

  return parsed;
}

function hashFile(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function cleanAssets() {
  ensureDirs();
  for (const entry of fs.readdirSync(assetsDir)) {
    if (entry === '.gitkeep') continue;
    fs.rmSync(path.join(assetsDir, entry), { recursive: true, force: true });
  }
}

function normalizeEntry(entry, index) {
  const id = safeId(entry.id);
  if (!id) throw new Error(`Bundled Bible entry ${index + 1} is missing a valid id.`);
  if (!entry.source) throw new Error(`Bundled Bible "${id}" is missing a source file.`);

  const sourcePath = path.resolve(projectRoot, String(entry.source));
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Bundled Bible source does not exist for "${id}": ${sourcePath}`);
  }

  const extension = path.extname(sourcePath).toLowerCase();
  if (!supportedExtensions.has(extension)) {
    throw new Error(`Bundled Bible "${id}" must be a .zip, .usfm, or .sfm file.`);
  }

  const filename = `${id}${extension}`;
  const outputPath = path.join(assetsDir, filename);
  const languageGuess = entry.languageGuess?.code
    ? {
        code: String(entry.languageGuess.code).trim().toLowerCase(),
        name: entry.languageGuess.name ? String(entry.languageGuess.name).trim() : undefined,
      }
    : undefined;

  return {
    id,
    sourcePath,
    outputPath,
    filename,
    label: entry.label ? String(entry.label).trim() : undefined,
    languageGuess,
  };
}

function jsString(value) {
  return JSON.stringify(value);
}

function writeGenerated(entries) {
  const lines = [
    'export type BundledBibleAsset = {',
    '  id: string;',
    '  filename: string;',
    '  asset: number;',
    '  label?: string;',
    '  fingerprint?: string;',
    '  languageGuess?: {',
    '    code: string;',
    '    name?: string;',
    '  };',
    '};',
    '',
  ];

  if (entries.length > 0) {
    lines.push('declare const require: (path: string) => number;', '');
  }

  if (entries.length === 0) {
    lines.push('export const bundledBibleAssets: readonly BundledBibleAsset[] = [];', '');
    fs.writeFileSync(generatedPath, lines.join('\n'));
    return;
  }

  lines.push('export const bundledBibleAssets: readonly BundledBibleAsset[] = [');

  for (const entry of entries) {
    const requirePath = toPosix(path.relative(path.dirname(generatedPath), entry.outputPath));
    lines.push('  {');
    lines.push(`    id: ${jsString(entry.id)},`);
    lines.push(`    filename: ${jsString(entry.filename)},`);
    if (entry.label) lines.push(`    label: ${jsString(entry.label)},`);
    lines.push(`    fingerprint: ${jsString(entry.fingerprint)},`);
    if (entry.languageGuess) {
      lines.push('    languageGuess: {');
      lines.push(`      code: ${jsString(entry.languageGuess.code)},`);
      if (entry.languageGuess.name) lines.push(`      name: ${jsString(entry.languageGuess.name)},`);
      lines.push('    },');
    }
    lines.push(`    asset: require(${jsString(requirePath)}),`);
    lines.push('  },');
  }

  lines.push('];', '');
  fs.writeFileSync(generatedPath, lines.join('\n'));
}

function writeAssetManifest(entries) {
  const manifest = {
    generatedAt: new Date().toISOString(),
    bibles: entries.map(({ id, filename, label, fingerprint, languageGuess }) => ({
      id,
      filename,
      label,
      fingerprint,
      languageGuess,
    })),
  };
  fs.writeFileSync(assetManifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

function run() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return 0;
  }

  ensureDirs();

  if (args.clear) {
    cleanAssets();
    writeGenerated([]);
    writeAssetManifest([]);
    console.log('Cleared bundled Bibles.');
    return 0;
  }

  const config = readConfig(args.configPath);
  cleanAssets();

  const entries = config.bibles.map(normalizeEntry);
  const seen = new Set();
  for (const entry of entries) {
    if (seen.has(entry.id)) {
      throw new Error(`Duplicate bundled Bible id: ${entry.id}`);
    }
    seen.add(entry.id);

    fs.copyFileSync(entry.sourcePath, entry.outputPath);
    entry.fingerprint = hashFile(entry.outputPath);
  }

  writeGenerated(entries);
  writeAssetManifest(entries);
  console.log(`Prepared ${entries.length} bundled Bible asset(s).`);
  return 0;
}

try {
  process.exit(run());
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
