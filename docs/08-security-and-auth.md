# 08 — Bezpieczeństwo, logowanie, sekrety

## Model dostępu

```
Uruchomienie aplikacji
   ↓
Bramka PIN (opcjonalna — włączana w ustawieniach)
   ↓
Logowanie kontem Google (Firebase Auth)
   ↓
Dostęp do danych users/{uid}
```

## Bramka PIN

- Kod: **4 cyfry**, ustawiany przez użytkownika w **Ustawieniach** (nie w buildzie).
- Hash (`sha256`) trzymamy w Keychain/Keystore na urządzeniu — nie w `.env`
  ani w kodzie źródłowym.
- Dopóki PIN nie jest ustawiony, bramka jest pomijana (od razu ekran logowania
  Google / aplikacja).
- Po poprawnym PIN zapisujemy znacznik sesji w Keychain z czasem ważności
  (30 dni). Wylogowanie kasuje znacznik.
- Limit prób: 5, potem blokada z narastającym opóźnieniem (30 s, 2 min, 10 min).
  Licznik w bezpiecznym magazynie, nie w stanie React.
- Zmiana / wyłączenie PIN w ustawieniach wymaga podania obecnego kodu.

**Uczciwa ocena:** PIN na urządzeniu to bariera wygody przed osobą z dostępem
do odblokowanego telefonu / APK, nie zastępuje Firebase Auth. Prawdziwą
kontrolą dostępu do danych są reguły Firestore związane z konkretnym UID.

## Logowanie Google

- `@react-native-google-signin/google-signin` → `idToken` → `firebase.auth()
  .signInWithCredential(GoogleAuthProvider.credential(idToken))`.
- Wymagane: SHA‑1 i SHA‑256 certyfikatu (debug oraz upload key z Play)
  dodane w konsoli Firebase, `google-services.json` w projekcie.
- **`google-services.json` nie trafia do repozytorium** — jest w `.gitignore`,
  a w repo leży `google-services.example.json` z opisem pól.

## Projekt Firebase

- Project ID: `mypantry-pl-app` (region danych: `eur3`, multi-region UE).
- Utworzony i skonfigurowany przez Firebase CLI: `firebase projects:create`,
  `firebase apps:create ANDROID`, `firebase apps:android:sha:create`,
  `firebase apps:sdkconfig`, `firebase firestore:databases:create`,
  `firebase deploy --only firestore`.
- Konfiguracja w repo: `.firebaserc`, `firebase.json`, `firebase/firestore.rules`,
  `firebase/firestore.indexes.json`, `firebase/storage.rules`.
- Plan **Blaze** (pay-as-you-go) aktywny — konto rozliczeniowe podłączone przez
  właściciela. Storage (domyślny bucket, `europe-west1`) utworzony i reguły wdrożone.
- Logowanie Google **włączone** w konsoli (Authentication → Sign-in method).
  `webClientId` (OAuth client typ 3) jest w `android/app/google-services.json`
  i trzeba go użyć w `GoogleSignin.configure({ webClientId: ... })`.
- Nazwa aplikacji widoczna na ekranie zgody OAuth (Google Sign-In) to
  osobne ustawienie — Google Cloud Console → *APIs & Services* →
  *OAuth consent screen* → *App name*. Nie ma do tego publicznego API dla
  projektów spoza organizacji Google Workspace (IAP Brands API odrzuca takie
  projekty), więc zmienia się je tylko ręcznie w konsoli.

## Reguły Firestore

Aplikacja jest jednoosobowa, więc reguły mogą być maksymalnie restrykcyjne.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {

    // Tylko właściciel aplikacji — konkretny UID z Firebase Auth.
    function isOwner() {
      return request.auth != null && request.auth.uid == 'OWNER_UID';
    }

    match /users/{uid}/{document=**} {
      allow read, write: if isOwner() && uid == request.auth.uid;
    }

    match /foodCache/{docId} {
      allow read: if isOwner();
      allow write: if isOwner();
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Reguły trzymamy w repo (`firebase/firestore.rules`) i wdrażamy przez
`firebase deploy --only firestore:rules`. Do reguł piszemy testy w emulatorze
(`@firebase/rules-unit-testing`) — przynajmniej: obcy UID nie czyta i nie pisze.

W repozytorium `OWNER_UID` jest już zastąpiony realnym identyfikatorem konta
właściciela, a reguły są wdrożone. Procedura zmiany konta: `docs/12-firebase-setup.md`.

Firebase Storage (zdjęcia przepisów) dostaje analogiczną regułę na
`users/{uid}/recipes/**`, dodatkowo z limitem rozmiaru pliku (5 MB) i wymogiem
typu `image/*` — Storage jest rozliczany za transfer, więc ograniczenie wejścia
jest zabezpieczeniem kosztowym, nie tylko porządkowym. Kasowanie plików ma
osobny warunek `allow delete`: przy usuwaniu nie ma `request.resource`, więc
warunek na rozmiar i typ blokowałby własnego właściciela.

## Klucz OpenAI — ryzyko przyjęte świadomie

Decyzja użytkownika: wywołania OpenAI idą **bezpośrednio z aplikacji**, bez
warstwy pośredniej. Konsekwencja: klucz API znajduje się w pakiecie aplikacji.

Obfuskacja (Hermes bytecode, ProGuard/R8, `react-native-obfuscating-transformer`)
**podnosi koszt** wydobycia klucza, ale go nie uniemożliwia. Skoro decyzja jest
podjęta, minimalizujemy skutki ewentualnego wycieku:

1. **Dedykowany klucz projektowy** OpenAI, używany wyłącznie przez tę aplikację.
2. **Twardy limit budżetu** na koncie OpenAI (miesięczny hard cap) — to jest
   najważniejsze zabezpieczenie finansowe.
3. **Alerty zużycia** na 25%/50%/100% limitu.
4. Klucz **nie** w repozytorium — wstrzykiwany na etapie builda ze zmiennej
   środowiskowej / EAS Secret.
5. Limity po stronie aplikacji: maksymalna liczba zapytań AI na dzień
   (licznik lokalny + w `users/{uid}`), timeout, brak retry w pętli.
6. Procedura na wypadek wycieku: rotacja klucza + nowy build — udokumentowana
   w `11-release.md`.
7. `AiRequestLog` daje wgląd w to, ile i jakich zapytań faktycznie poszło.

> Jeśli w przyszłości zmienisz zdanie, najtańszą alternatywą jest pojedyncza
> funkcja w Firebase Cloud Functions działająca jako proxy — mieści się
> w darmowym limicie przy tej skali użycia. Warstwa `services/ai/` jest
> zaprojektowana tak, żeby podmiana transportu nie ruszała reszty kodu.

## Pozostałe zasady

- Żadnych sekretów w repozytorium: `.env`, `google-services.json`, keystore
  w `.gitignore`.
- Klucz USDA również przez konfigurację builda (jest darmowy, ale i tak).
- Uprawnienia Androida ograniczone do minimum: `CAMERA` (zdjęcia przepisów,
  później skanowanie kodów), `RECORD_AUDIO` (asystent). Prosimy o nie dopiero
  w momencie użycia funkcji, z wyjaśnieniem po polsku. Wybór zdjęcia z galerii
  idzie przez selektor systemowy i nie wymaga dostępu do pamięci.
- Dane wrażliwe zdrowotne (waga, wzrost, wiek) zostają w Firestore użytkownika
  i **nigdy** nie są wysyłane do OpenAI.
- Do OpenAI wysyłamy wyłącznie minimum kontekstu potrzebne dla danego
  przypadku użycia (`06-features/09-ai.md`).
