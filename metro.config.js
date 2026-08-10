const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const exclusionList =
  require('metro-config/private/defaults/exclusionList').default;

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  // npm/patch-package tworzy tymczasowe katalogi `.pkg-XXXX` w node_modules
  // i je usuwa; FallbackWatcher na Windowsie wtedy pada z ENOENT.
  // Gradle też kasuje android/build w zależkach natywnych — to samo.
  resolver: {
    blockList: exclusionList([
      /node_modules[/\\]\..*/,
      /node_modules[/\\].+[/\\]android[/\\]build[/\\].*/,
    ]),
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
