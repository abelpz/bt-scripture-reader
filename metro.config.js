const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const { resolve } = require('metro-resolver');

const projectRoot = __dirname;
/** Sibling monorepo — same layout as package.json `file:../bt-toolkit/...` deps */
const toolkitPackages = path.resolve(projectRoot, '../bt-toolkit/packages');

const config = getDefaultConfig(projectRoot);

// npm `file:` deps are symlinks to ../bt-toolkit; Metro must watch targets and follow links on Windows
config.watchFolders = [projectRoot, toolkitPackages];
config.resolver.unstable_enableSymlinks = true;

config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];

config.resolver.extraNodeModules = {
  '@bt-toolkit/door43-bp': path.resolve(toolkitPackages, 'door43-bp'),
  '@bt-toolkit/door43-core': path.resolve(toolkitPackages, 'core/door43-core'),
  '@bt-toolkit/door43-parsers': path.resolve(toolkitPackages, 'core/door43-parsers'),
  '@bt-toolkit/usfm-processor': path.resolve(toolkitPackages, 'scripture/usfm-processor'),
};

config.resolver.assetExts = Array.from(
  new Set([...(config.resolver.assetExts ?? []), 'zip', 'usfm', 'sfm'])
);

/**
 * Barrel `dist/index.js` pulls in `cli-tester.js`, which uses `import.meta` (unsupported in Hermes).
 * The app only needs `BookPackageService` — resolve the package entry to that module directly.
 */
const door43BpService = path.resolve(
  toolkitPackages,
  'door43-bp/dist/lib/book-package-service.js'
);

config.resolver.unstable_enablePackageExports = true;
// Prefer compiled `dist/` — toolkit TS sources use `.js` specifiers that Metro won't map from `.ts`.
config.resolver.unstable_conditionNames = ['import', 'require', 'default'];
config.transformer.unstable_allowRequireContext = true;
config.transformer.unstable_transformImportMeta = true;
config.transformer.transformIgnorePatterns = [
  `node_modules/(?!(${[
    '@bt-toolkit/door43-bp',
    '@bt-toolkit/door43-core',
    '@bt-toolkit/door43-parsers',
    '@bt-toolkit/usfm-processor',
    'nativewind',
    'react-native-css-interop',
  ].join('|')}))`,
];

const upstreamResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@bt-toolkit/door43-bp') {
    return { type: 'sourceFile', filePath: door43BpService };
  }
  if (upstreamResolveRequest) {
    return upstreamResolveRequest(context, moduleName, platform);
  }
  return resolve(context, moduleName, platform);
};

module.exports = withNativeWind(config, {
  input: './global.css',
  forceWriteFileSystem: true,
});
