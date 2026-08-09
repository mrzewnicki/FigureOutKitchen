# 12 — Konfiguracja Firebase (stan i procedura)

## Stan obecny: skonfigurowane

| Element | Wartość / stan |
|---|---|
| Project ID | `figureoutkitchen` |
| Poprzedni projekt | `mypantry-pl-app` (legacy w `.firebaserc`) |
| Aplikacja Android | `pl.mypantry.app` (`1:1069067148207:android:785f216dec4b277e836d5a`) |
| Firestore | włączony, region `eur3` (multi-region UE) — **nie do zmiany** |
| Storage | włączony, bucket `figureoutkitchen.firebasestorage.app`, `europe-west1` |
| Logowanie Google | włączone (`firebase deploy --only auth`, konfiguracja w `firebase.json`) |
| `google-services.json` | w `android/app/`, poza repozytorium |
| Reguły i indeksy | wdrożone na `figureoutkitchen` |

Konfiguracja w repozytorium: `.firebaserc`, `firebase.json`,
`firebase/firestore.rules`, `firebase/storage.rules`,
`firebase/firestore.indexes.json`, `android/app/google-services.example.json`.

CLI (konto `ootexh@gmail.com`):

```powershell
npx firebase use figureoutkitchen
npx firebase deploy --only firestore,storage,auth
npx firebase apps:sdkconfig ANDROID 1:1069067148207:android:785f216dec4b277e836d5a --out android/app/google-services.json
```

Po odświeżeniu `google-services.json` ustaw `GOOGLE_WEB_CLIENT_ID` w `.env`
na `client_id` typu 3 (Web client) z tego pliku.

## Odciski certyfikatu podpisywania

```
Keystore: android/app/debug.keystore (alias androiddebugkey, hasło android)
SHA-1:   A0:D3:95:E4:3F:CD:C4:82:C7:6F:CA:1F:17:B0:C8:11:5B:2F:3A:B6
SHA-256: E5:54:98:F0:CB:6C:2B:03:69:61:11:92:93:71:B2:00:E5:8E:9A:E0:A3:83:3E:A9:98:10:49:BC:93:00:BF:92
```

Zarejestrowane w Firebase (`apps:android:sha:create`). Odtworzenie:

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" `
  -list -v -keystore "android\app\debug.keystore" `
  -alias androiddebugkey -storepass android
```

> **Nie podmieniaj `android/app/debug.keystore` bez potrzeby.** Odcisk SHA‑1 jest
> zarejestrowany w Firebase i w `google-services.json` (`oauth_client` typu 1).
> Nowy keystore = inny odcisk = logowanie Google kończy się `DEVELOPER_ERROR`,
> dopóki nowy odcisk nie zostanie dodany i `google-services.json` pobrany ponownie.
>
> Przy migracji z `mypantry-pl-app` wygenerowano **nowy** debug keystore, bo Google
> nie pozwala na ten sam `(packageName, SHA-1)` w dwóch projektach naraz — stary
> klient OAuth był zablokowany do wygaśnięcia soft-delete starej appki (~30 dni).
> Kopia poprzedniego keystore: `%USERPROFILE%\figureoutkitchen-migration\`.
>
> To keystore debug (hasło `android`). Przy aplikacji prywatnej akceptowalne —
> kontrolą dostępu do danych są reguły Firestore przypięte do `OWNER_UID`.

## Właściciel przypięty w regułach

Reguły wskazują konkretne konto: UID `4vdRX16mNnZI8eovZekfBLdiAWh1`
(logowanie Google `ootexh@gmail.com` na projekcie `figureoutkitchen`).

Gdybyś zmienił konto Google, procedura jest taka:

1. Firebase Console → Authentication → Users → skopiuj nowy identyfikator.
2. Podmień UID w `firebase/firestore.rules` i `firebase/storage.rules`.
3. Wdróż: `npx firebase deploy --only firestore:rules,storage`
4. Stare dane zostają pod poprzednim UID (nie są automatycznie przenoszone).

UID nie jest sekretem — to identyfikator konta, nie poświadczenie.

## Nazwa na ekranie zgody OAuth

Ustawiana przez `firebase.json` → `auth.providers.googleSignIn`
(`oAuthBrandDisplayName`, `supportEmail`) i `firebase deploy --only auth`.
Ewentualne doprecyzowanie: Google Cloud Console → APIs & Services →
OAuth consent screen.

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
- Użytkownik widoczny w Authentication projektu `figureoutkitchen`
- Zapis produktu tworzy dokument w `users/{uid}/products`
- Testy reguł przechodzą: `npm run test:rules`
- Po pierwszym logowaniu: UID w regułach zaktualizowany i wdrożony
