# 11 — Build i publikacja

## Cel dystrybucji

Google Play → **Internal testing**, lista testerów zawierająca wyłącznie jedno
konto Google (właściciela). Aplikacja nie jest publikowana produkcyjnie.

Uwaga praktyczna: Google wymaga od nowych kont deweloperskich osobistych
weryfikacji, a dla aplikacji tworzonych przez konta osobiste bywa wymagane
testowanie zamknięte przed produkcją. Ścieżka *internal testing* pozostaje
najprostsza, ale warunki Play trzeba zweryfikować w konsoli przed pierwszą
publikacją — to zadanie w `plan/roadmap.md`.

## Konfiguracja aplikacji

```
applicationId:  pl.mypantry.app
versionName:    semver, np. 0.3.0
versionCode:    monotonicznie rosnący integer
minSdkVersion:  28
compileSdk / targetSdkVersion: 36
```

## Środowisko budowania

Gradle wymaga wskazania JDK i SDK. Na maszynie deweloperskiej:

```powershell
$env:JAVA_HOME   = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat assembleDebug
```

Ścieżka SDK jest też zapisana w `android/local.properties` (plik lokalny,
poza repozytorium).

> **Katalog projektu musi być w ASCII.** Android Gradle Plugin przerywa build
> przy znakach narodowych w ścieżce. Szczegóły: `docs/02-architecture.md`.

## Zmienne budowania (sekrety)

| Zmienna | Źródło | Uwagi |
|---|---|---|
| `OPENAI_API_KEY` | EAS Secret / `.env` lokalnie | Nigdy w repo. Rotacja przy podejrzeniu wycieku. |
| `USDA_API_KEY` | EAS Secret / `.env` | Darmowy klucz. |
| `google-services.json` | pobrane z Firebase | W `.gitignore`, w repo tylko `.example`. |
| keystore (upload key) | poza repo, kopia zapasowa offline | Utrata = brak możliwości aktualizacji aplikacji. |
| PIN (4 cyfry) | Keychain na urządzeniu | Ustawiany w ustawieniach aplikacji; nie w buildzie. |

## Warianty

- `development` — dev client, logi, emulator Firestore opcjonalnie.
- `preview` — APK do instalacji ręcznej, produkcyjne endpointy.
- `production` — AAB podpisany upload key, obfuskacja włączona.

## Obfuskacja

W wariancie produkcyjnym: R8/ProGuard dla warstwy natywnej, Hermes bytecode
dla JS, dodatkowo obfuskator JS dla modułu z konfiguracją kluczy.
Świadomość ograniczeń: `08-security-and-auth.md`.

## Procedura wydania

1. `npm test && npx tsc --noEmit && npm run lint` — zielone.
2. Podbicie `versionName` i `versionCode`.
3. Build AAB (`eas build --platform android --profile production` lub
   `./gradlew bundleRelease`).
4. Instalacja lokalna wariantu `preview` i test dymny: PIN → logowanie →
   dodanie produktu → wygenerowanie listy zakupów.
5. Upload AAB do Play Console → ścieżka Internal testing.
6. Notatki wydania po polsku (co doszło z którego MVP).
7. Tag w gicie: `v0.3.0`.

## Rotacja klucza OpenAI (procedura awaryjna)

1. Unieważnij klucz w panelu OpenAI.
2. Wygeneruj nowy, podmień EAS Secret / `.env`.
3. Zbuduj i wydaj nową wersję do Internal testing.
4. Sprawdź w panelu OpenAI, czy zużycie na starym kluczu ustało.

## Kopie zapasowe danych

Firestore w planie darmowym nie ma automatycznych kopii. Skrypt
`tools/export-firestore.ts` eksportuje dane użytkownika do JSON — uruchamiany
ręcznie przed większymi migracjami schematu.
