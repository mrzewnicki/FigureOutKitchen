# 09 — Lokalizacja

Jedyny język UI to **polski**. Mimo to każdy tekst przechodzi przez klucz i18n,
żeby dodanie języka w przyszłości nie wymagało przepisywania ekranów.
**Nie budujemy przełącznika języka.**

## Konfiguracja

```
src/i18n/
  index.ts            # inicjalizacja i18next
  locales/pl.json     # jedyny plik tłumaczeń
```

```ts
i18n.init({
  lng: 'pl',
  fallbackLng: 'pl',
  resources: { pl: { translation: pl } },
  interpolation: { escapeValue: false },
  returnNull: false,
});
```

## Konwencja kluczy

```
<obszar>.<ekran|komponent>.<element>[.<wariant>]
```

Przykłady:

```
pantry.list.title
pantry.list.empty.description
pantry.addProduct.field.quantity.label
pantry.addProduct.action.save
recipes.detail.section.ingredients
recipes.find.action.showAlmostReady
shopping.mode.action.markPurchased
common.action.cancel
common.unit.g
errors.network.offline
```

Zasady:
- `common.*` dla rzeczy powtarzalnych (akcje, jednostki, dni tygodnia).
- `errors.*` dla komunikatów błędów; nigdy nie pokazujemy treści z wyjątku.
- Klucze **po angielsku**, wartości po polsku.
- Brak konkatenacji stringów — używamy interpolacji:
  `t('shopping.summary.itemsCount', { count })`.

## Pluralizacja

Polski ma trzy formy mnogie. i18next obsługuje je przez sufiksy:

```json
{
  "pantry.list.itemsCount_one": "{{count}} produkt",
  "pantry.list.itemsCount_few": "{{count}} produkty",
  "pantry.list.itemsCount_many": "{{count}} produktów"
}
```

Testujemy zawsze na 1, 2, 5, 22, 25.

Wybór formy robi `Intl.PluralRules`, którego Hermes na Androidzie nie ma —
bez polyfillu (`@formatjs/intl-pluralrules`, ładowany w `src/i18n/index.ts`
przed `init`) i18next nie dopasowuje żadnego sufiksu i wyświetla surowy klucz.
Polyfill trzeba sprawdzać na urządzeniu, bo w Node (testy) `Intl.PluralRules`
jest dostępny i problem się nie ujawnia.

## Formatowanie

- Liczby i jednostki: `Intl.NumberFormat('pl-PL')`, separator dziesiętny
  przecinek. Kalorie bez miejsc dziesiętnych, makro z jednym.
- Daty: `date-fns` z locale `pl`. Format krótki `d MMM`, pełny `d MMMM yyyy`.
  W polach formularza (`DateField` / `DateStepper`) wyświetlamy `DD.MM.RRRR`.
- Natywny date picker Androida (`@react-native-community/datetimepicker`)
  lokalizuje się według **locale aplikacji**, nie i18next. Dlatego w
  `MainApplication` wymuszamy `pl` (`AppCompatDelegate.setApplicationLocales`)
  oraz deklarujemy `android:localeConfig` (`res/xml/locales_config.xml`),
  żeby miesiące i dni w dialogu były po polsku także przy angielskim systemie.
- Jednostki wyświetlane: `g`, `kg`, `mg`, `ml`, `l`, `szt.`, `opak.`
  — klucze `common.unit.<unit>` i `common.unit.<unit>.short`.
- Jednostki w kodzie zawsze angielskie (`piece`, `package`), mapowanie na
  polskie skróty tylko w warstwie prezentacji.

## Teksty dla asystenta głosowego

Frazy rozpoznawane przez asystenta (`voice.commands.*`) i teksty czytane przez
TTS (`voice.speech.*`) także są w `pl.json`. Rozpoznawanie komend korzysta
z listy synonimów zapisanej jako tablica:

```json
{
  "voice.commands.addProduct": ["dodaj", "wrzuć", "kup"],
  "voice.speech.stepIntro": "Krok {{number}} z {{total}}."
}
```

## Weryfikacja

- Lint blokuje literały tekstowe w JSX (reguła `no-literal-string`
  z wyjątkami na znaki i liczby).
- Skrypt `tools/i18n-check.ts`: wykrywa klucze nieużywane i użyte, a brakujące
  w `pl.json`. Uruchamiany przed commitem funkcji.
