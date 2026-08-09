module.exports = {
  presets: ['@react-native/babel-preset'],
  plugins: [
    [
      'module-resolver',
      {
        root: ['./src'],
        alias: {'@': './src'},
        extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
      },
    ],
    [
      'module:react-native-dotenv',
      {
        moduleName: '@env',
        path: '.env',
        safe: false,
        allowUndefined: true,
      },
    ],
    // Zod 4 publikuje `export * as ns from ...`, czego preset React Native
    // sam nie transformuje — bez tej wtyczki bundling kończy się błędem składni.
    '@babel/plugin-transform-export-namespace-from',
    // Polyfill `Intl.PluralRules` (@formatjs) używa statycznych bloków klasy,
    // których preset React Native nie transformuje — bundling kończy się
    // błędem składni.
    '@babel/plugin-transform-class-static-block',
    // Musi pozostać ostatni na liście.
    'react-native-worklets/plugin',
  ],
};
