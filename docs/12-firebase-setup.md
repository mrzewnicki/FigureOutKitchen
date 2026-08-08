# 12 — Konfiguracja Firebase (stan i procedura)

## Stan obecny: skonfigurowane

| Element | Wartość / stan |
|---|---|
| Project ID | `mypantry-pl-app` |
| Plan | Blaze (pay-as-you-go), konto rozliczeniowe podłączone |
| Aplikacja Android | `pl.mypantry.app` |
| Firestore | włączony, region `eur3` (multi-region UE) — **nie do zmiany** |
| Storage | włączony, bucket domyślny, `europe-west1` |
| Logowanie Google | włączone w Authentication → Sign-in method |
| `google-services.json` | w `android/app/`, poza repozytorium |
| Reguły i indeksy | wdrożone przez `firebase deploy --only firestore` |

Konfiguracja w repozytorium: `.firebaserc`, `firebase.json`,
`firebase/firestore.rules`, `firebase/storage.rules`,
`firebase/firestore.indexes.json`, `android/app/google-services.example.json`.

## Odciski certyfikatu podpisywania

```
Keystore: android/app/debug.keystore (alias androiddebugkey, hasło android)
SHA-1:   5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25
SHA-256: FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C
```

Odtworzenie w każdej chwili:

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" `
  -list -v -keystore "android\app\debug.keystore" `
  -alias androiddebugkey -storepass android
```

> **Nie podmieniaj `android/app/debug.keystore`.** Ten odcisk SHA‑1 jest
> zarejestrowany w Firebase i zapisany w `google-services.json`
> (`oauth_client` typu 1). Nowy keystore = inny odcisk = logowanie Google kończy
> się błędem `DEVELOPER_ERROR`, dopóki nowy odcisk nie zostanie dodany
> w konsoli i `google-services.json` pobrany ponownie. Dlatego plik jest
> w repozytorium świadomie (wyjątek w `.gitignore`).
>
> To domyślny keystore debug szablonu React Native, więc jego odcisk jest znany
> publicznie. Przy aplikacji prywatnej to akceptowalne, bo faktyczną kontrolą
> dostępu do danych są reguły Firestore przypięte do `OWNER_UID` — obca osoba
> zaloguje się swoim kontem Google i nie zobaczy niczego. Jeśli kiedyś zechcesz
> keystore wyłącznie własny, kolejność jest taka: wygeneruj nowy → dodaj jego
> SHA‑1 i SHA‑256 w konsoli Firebase → pobierz nowy `google-services.json` →
> dopiero potem podmień plik keystore.

## Właściciel przypięty w regułach

Reguły wskazują konkretne konto: UID `jbrukhgsopgGlBJQhX1CdU8OFv22`
(logowanie Google, konto utworzone przy pierwszym udanym logowaniu). Reguły
i indeksy są wdrożone, więc aplikacja może czytać i pisać.

UID nie jest sekretem — to identyfikator konta, nie poświadczenie. Sam w sobie
nie daje dostępu, bo Firebase weryfikuje token logowania.

Gdybyś zmienił konto Google, procedura jest taka:

1. Zaloguj się w aplikacji nowym kontem.
2. Firebase Console → Authentication → Users → skopiuj nowy identyfikator.
3. Podmień UID w `firebase/firestore.rules` i `firebase/storage.rules`.
4. Wdróż: `npx firebase deploy --only firestore:rules,storage`
5. Stare konto usuń z Authentication, a jego dane z `users/{stary-uid}`.

## Pozostałe kroki

### 1. Nazwa na ekranie zgody OAuth (kosmetyka)

Google Cloud Console → APIs & Services → OAuth consent screen → App name.
Nie ma do tego publicznego API dla projektów spoza organizacji Workspace,
więc wyłącznie ręcznie w konsoli.

## Testy reguł w emulatorze

```powershell
npm run test:rules
```

Skrypt sam startuje emulatory Firestore i Storage (`firebase emulators:exec`),
uruchamia testy i gasi emulatory. Porty są w `firebase.json`.

Testy leżą w `firebase/tests/`, poza główną konfiguracją Jest (działają w Node,
nie w React Native — dlatego osobne `jest.rules.config.js` i `tsconfig.rules.json`).
UID właściciela czytają wprost z plików `.rules`, więc po zmianie konta nie ma
drugiego miejsca do poprawienia.

Zakres: właściciel czyta i pisze tylko własne `users/{uid}`, obcy UID i gość nie
mają dostępu, `foodCache` tylko dla właściciela, ścieżki poza modelem danych są
zamknięte, a w Storage przechodzą wyłącznie obrazy poniżej 5 MB w
`users/{uid}/recipes/`.

> **Emulator wymaga Javy.** `firebase emulators:exec` woła `java -version`.
> Jeśli nie ma jej w `PATH`, użyj runtime’u z Android Studio:
>
> ```powershell
> $env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
> $env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
> ```

## Weryfikacja całości

- Build przechodzi: `cd android; .\gradlew.bat assembleDebug`
- Logowanie Google kończy się wejściem na zakładki
- Użytkownik widoczny w Authentication
- Zapis produktu tworzy dokument w `users/{uid}/products`
- Testy reguł przechodzą: `npm run test:rules`
