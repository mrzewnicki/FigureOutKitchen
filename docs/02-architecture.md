# 02 — Architektura

## Stack

| Warstwa | Wybór | Uzasadnienie |
|---|---|---|
| Framework | React Native `0.86.2` + React `19.2.3`, TypeScript `strict` | Wymóg specyfikacji. |
| Toolchain | **React Native CLI** (`@react-native-community/cli`), build lokalnie przez Gradle | Decyzja D1: pełna kontrola nad katalogiem `android/`, bez zależności od usługi zewnętrznej. |
| Minimalny Android | `minSdkVersion 28` (Android 9), `compileSdk`/`targetSdk` 36 | Wymóg specyfikacji. |
| Identyfikator | `pl.mypantry.app` | Decyzja D4. Po publikacji w Play nie do zmiany. |
| Nawigacja | React Navigation 7 (native-stack + bottom-tabs) | Standard ekosystemu, wsparcie dla deep linków potrzebnych asystentowi głosowemu. |
| Stan UI | Zustand 5 | Lekki, bez boilerplate’u, łatwy do testowania. |
| Dane zdalne | `@react-native-firebase/firestore` z `persistence: true` | Natywny SDK, offline-first out of the box, listenery realtime. |
| Auth | `@react-native-firebase/auth` + `@react-native-google-signin/google-signin` | Wymóg: logowanie tylko kontem Google. |
| Animacje | `react-native-reanimated` 4 + `react-native-worklets` + `react-native-gesture-handler` | Płynne animacje na wątku UI. Reanimated 4 wymaga osobnej paczki worklets i wtyczki Babel na końcu listy. |
| i18n | `i18next` + `react-i18next` + `@formatjs/intl-pluralrules` | Klucze od początku, jeden namespace na feature. Hermes na Androidzie nie ma `Intl.PluralRules`, więc bez polyfillu i18next nie wybiera form `_one/_few/_many` i pokazuje surowy klucz. Polyfill używa statycznych bloków klasy — wymaga wtyczki `@babel/plugin-transform-class-static-block`. |
| Ikony | `lucide-react-native` + `react-native-svg` | Jeden spójny zestaw, waga „regular”. |
| Konfiguracja builda | `react-native-dotenv` (moduł `@env`) | Wartości z `.env` wstrzykiwane przez Babel; brak zmian natywnych. |
| Magazyn bezpieczny | `react-native-keychain` | Sesja PIN i licznik nieudanych prób. |
| Walidacja | `zod` 4 | Dane z sieci i z Firestore wchodzą jako `unknown` i są walidowane. Wymaga wtyczki `@babel/plugin-transform-export-namespace-from` — zod 4 publikuje `export * as ns from`, czego preset React Native sam nie transformuje i bundling kończy się błędem składni. |
| Daty | `date-fns` z locale `pl` | — |
| Pliki użytkownika | `@react-native-firebase/storage` + `react-native-image-picker` | Zdjęcia przepisów. Selektor systemowy skaluje i kompresuje obraz przed uploadem, więc nie dokładamy osobnej biblioteki do obróbki grafiki. |
| Kamera / kody kreskowe | `react-native-vision-camera` 4.x (wbudowany code scanner / ML Kit) | Skanowanie EAN-8/13 offline. `VisionCamera_enableCodeScanner=true` w `android/gradle.properties`. |
| STT | `@react-native-voice/voice` → `yet-another-react-native-voice@4` (alias npm) | Rozpoznawanie mowy przez silnik systemowy Androida. Alias dostarcza TurboModule pod New Architecture (oryginał 3.2.4 jest zarchiwizowany i pada na `NativeModules.Voice === null`). Patch w `patches/@react-native-voice+voice+4.0.0.patch`: bezpieczny lookup `TurboModuleRegistry.get('Voice')` i brak `NativeEventEmitter` na Proxy (inaczej crash przy imporcie, gdy moduł jeszcze niegotowy / brak `__turboModuleProxy`). |
| TTS | `react-native-tts` | Czytanie kroków i opisów. |
| Keep-awake | `@sayem314/react-native-keep-awake` | Blokada wygaszania w trybie gotowania. |
| Powiadomienia lokalne | `@notifee/react-native` | Minutnik kroków gotowania. |
| Testy | Jest + `@testing-library/react-native` | Nacisk na testy `src/domain/`. |
| Jakość | ESLint + Prettier + `tsc --noEmit` w CI lokalnym | — |

## Wymagania środowiska

| Element | Wymaganie | Uwagi |
|---|---|---|
| Node | `>= 20.19.4` (używamy 24 LTS) | React Native 0.86 nie uruchomi się na starszym. |
| JDK | 17–21 | Wystarczy JDK wbudowany w Android Studio (`<Android Studio>\jbr`). |
| Android SDK | platform 36, build-tools 36.0.0, NDK 27.1.12297006 | NDK dociąga się przy pierwszym buildzie. |
| `JAVA_HOME` | ścieżka do JDK | Wymagane przez Gradle. |
| `ANDROID_HOME` | ścieżka do SDK | Alternatywnie `sdk.dir` w `android/local.properties`. |

> **Ograniczenie krytyczne: ścieżka projektu musi być w ASCII.**
> Android Gradle Plugin odrzuca katalogi ze znakami narodowymi
> (`Your project path contains non-ASCII characters`), a nowa architektura
> React Native kompiluje C++ przez CMake/NDK, które również sobie z nimi nie
> radzi. Dlatego projekt mieszka w `P:\MojaSpizarnia`, a nie w katalogu
> z polskimi znakami. Nie zmieniamy tego.

## Warstwy

```
src/
  app/            # bootstrap: providery, nawigacja, i18n, motyw, gate PIN
  domain/         # CZYSTA logika: typy, wzory, algorytmy. Zero I/O, zero React.
  data/           # repozytoria Firestore, mapowanie DTO <-> model, cache źródeł zewnętrznych
  services/       # integracje: OpenAI, OpenFoodFacts, USDA, kamera, STT, TTS
  features/       # ekrany i komponenty pogrupowane funkcjonalnie
  ui/             # design system: tokeny, prymitywy, wspólne komponenty
  i18n/           # locales/pl.json, konfiguracja
  shared/         # hooki, utilsy, typy pomocnicze
```

Reguła zależności (jednokierunkowa):

```
features ──► domain
features ──► data ──► domain
features ──► services
domain  ──► (nic)
```

`domain` nie importuje niczego z `data`, `services`, `features` ani z React.
To pozwala testować algorytmy bez emulatora i bez Firebase.

## Struktura `features/`

Każdy feature ma ten sam kształt:

```
features/inventory/
  screens/          # ekrany podpięte pod nawigację
  components/       # komponenty lokalne
  hooks/            # hooki łączące repozytoria z ekranami
  inventory.routes.ts
  index.ts
```

## Nawigacja

```
RootNavigator
├─ PinGate            (jeśli PIN nie potwierdzony w tej sesji)
├─ AuthStack          (logowanie Google)
└─ MainTabs
   ├─ Pantry          → PantryList, ProductDetail, AddProduct, BarcodeScanner
   ├─ Recipes         → RecipeList, RecipeDetail, RecipeEdit, FindRecipe, CookingMode
   ├─ Calendar        → CalendarWeek, DayPlan, MealEdit
   ├─ Shopping        → ShoppingLists, ShoppingListDetail, ShoppingMode
   └─ More            → Settings, Equipment, Calculators, VoiceSettings
```

Każdy ekran ma stabilną nazwę trasy w `en` (np. `Pantry.List`), bo asystent
głosowy nawiguje po nazwach tras zmapowanych ze fraz polskich
(`10-voice-assistant.md`).

## Dostęp do danych

- Jedno repozytorium na agregat (`ProductRepository`, `InventoryRepository`,
  `RecipeRepository`, `PlanRepository`, `ShoppingRepository`, `SettingsRepository`).
- Repozytorium zwraca **modele domenowe**, nigdy surowe `DocumentSnapshot`.
- Odczyt na ekranach przez listenery (`onSnapshot`) opakowane w hooki
  (`useInventory()`), zapis przez metody repozytorium.
- Firestore ma włączoną trwałą pamięć podręczną — aplikacja działa offline
  dla danych własnych. Funkcje wymagające sieci (AI, USDA, OFF) muszą jawnie
  obsłużyć brak połączenia.

## Obliczenia i cache

Wyniki kalkulacji (`nutritionCache` w przepisie, agregaty stanu) traktujemy jako
**cache wyliczalny**, nie jako źródło prawdy. Każdy cache przechowuje
`computedAt` i `inputsHash`; jeśli hash się nie zgadza, liczymy od nowa.

## Obsługa błędów

- Warstwa `services` rzuca typowane błędy (`ExternalServiceError`,
  `RateLimitError`, `OfflineError`).
- Ekrany pokazują komunikat z i18n i akcję naprawczą; nigdy surowy błąd.
- Błędy AI nigdy nie blokują funkcji podstawowej — degradujemy się do wersji
  bez sugestii.

## Wydajność

- Listy przez `FlashList` lub `FlatList` z `getItemLayout` — katalog produktów
  może mieć tysiące pozycji.
- Wyszukiwanie produktów po `nameNormalized` (bez diakrytyków, lowercase)
  z indeksem prefiksowym w pamięci.
- Algorytmy dopasowania przepisów i prognozy uruchamiane w `useMemo` na
  zmaterializowanym stanie, nie w renderze.
