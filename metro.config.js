const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

config.resolver.unstable_enablePackageExports = true;
config.resolver.unstable_conditionNames = ['require', 'default'];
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

module.exports = withNativeWind(config, {
  input: './global.css',
  forceWriteFileSystem: true,
});
