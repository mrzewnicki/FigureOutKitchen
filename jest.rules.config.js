/**
 * Testy reguł bezpieczeństwa działają w Node (nie w React Native) i wymagają
 * uruchomionych emulatorów Firestore i Storage. Uruchamiaj przez
 * `npm run test:rules`, które startuje emulatory samo.
 */
module.exports = {
  testEnvironment: 'node',
  rootDir: __dirname,
  testMatch: ['<rootDir>/firebase/tests/**/*.test.ts'],
  setupFilesAfterEnv: ['<rootDir>/firebase/tests/jest.setup.ts'],
  transform: {
    '^.+\\.ts$': [
      'babel-jest',
      {
        babelrc: false,
        configFile: false,
        presets: [
          ['@babel/preset-env', { targets: { node: 'current' } }],
          '@babel/preset-typescript',
        ],
      },
    ],
  },
  testTimeout: 20000,
};
