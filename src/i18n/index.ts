// Hermes na Androidzie nie ma `Intl.PluralRules`, a bez niego i18next nie
// wybiera formy „porcja / porcje / porcji” i pokazuje surowy klucz. Polyfill
// musi się wykonać przed `init`, więc importy idą pierwsze.
import '@formatjs/intl-pluralrules/polyfill';
import '@formatjs/intl-pluralrules/locale-data/pl';

import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';

import pl from './locales/pl.json';

export const APP_LANGUAGE = 'pl';

/**
 * Aplikacja jest wyłącznie po polsku, ale wszystkie teksty przechodzą przez
 * klucze i18n — patrz docs/09-localization.md. Nie budujemy przełącznika języka.
 */
void i18n.use(initReactI18next).init({
  lng: APP_LANGUAGE,
  fallbackLng: APP_LANGUAGE,
  resources: {pl: {translation: pl}},
  interpolation: {escapeValue: false},
  returnNull: false,
  compatibilityJSON: 'v4',
});

export default i18n;
