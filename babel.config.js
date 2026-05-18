/**
 * NativeWind v4 / Expo SDK 54
 * See https://www.nativewind.dev/docs/getting-started/installation
 *
 * `nativewind/babel` resolves to react-native-css-interop/babel, which returns
 * `{ plugins: [...] }` (a preset-shaped factory). Some Metro+Babel merges treat that
 * incorrectly as a plugin ("plugins is not a valid Plugin property").
 * Spreading css-interop's plugin list avoids that while matching upstream behavior.
 */
module.exports = function (api) {
  api.cache(true);
  const { plugins: cssInteropPlugins } = require('react-native-css-interop/babel')();
  const plugins = cssInteropPlugins.filter((entry) => {
    const id = typeof entry === 'string' ? entry : entry?.[0];
    return id !== 'react-native-worklets/plugin';
  });
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }]],
    plugins,
  };
};
