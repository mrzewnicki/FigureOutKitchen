module.exports = {
  root: true,
  extends: '@react-native',
  ignorePatterns: ['node_modules/', 'android/', 'coverage/'],
  rules: {
    // Style zależą od motywu (jasny/ciemny), więc powstają w czasie renderu.
    // Wyciąganie ich do StyleSheet.create wymagałoby duplikowania palet.
    'react-native/no-inline-styles': 'off',
    // `void promise` jest naszym jawnym oznaczeniem operacji bez oczekiwania.
    'no-void': 'off',
  },
  overrides: [
    {
      // Czystość warstwy domenowej: bez React, bez I/O, bez zależności na wyższe warstwy.
      files: ['src/domain/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {name: 'react', message: 'src/domain musi być wolne od React.'},
              {
                name: 'react-native',
                message: 'src/domain musi być wolne od React Native.',
              },
            ],
            patterns: [
              {
                group: [
                  '@/data/*',
                  '@/services/*',
                  '@/features/*',
                  '@/ui/*',
                  '@/app/*',
                  '@react-native-firebase/*',
                  'react-native-*',
                ],
                message:
                  'src/domain nie może zależeć od warstw wyższych ani od bibliotek natywnych.',
              },
            ],
          },
        ],
      },
    },
    {
      // Teksty widoczne dla użytkownika wyłącznie przez i18n.
      files: ['src/features/**/*.tsx', 'src/ui/**/*.tsx', 'src/app/**/*.tsx'],
      plugins: ['i18next'],
      rules: {
        'i18next/no-literal-string': [
          'warn',
          {
            mode: 'jsx-text-only',
            'should-validate-template': true,
          },
        ],
      },
    },
  ],
};
