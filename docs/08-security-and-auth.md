# 08 — Bezpieczeństwo, logowanie, sekrety

## Model dostępu

```
Uruchomienie aplikacji
   ↓
Bramka PIN (statyczna dla builda)
   ↓
Logowanie kontem Google (Firebase Auth)
   ↓
Dostęp do danych users/{uid}
```

## Bramka PIN

- Kod: **8138**, stały dla builda, zgodnie ze specyfikacją.
- Nie trzymamy go jako czystego stringa w kodzie ekranu. Trzymamy hash
  (`sha256`) w konfiguracji builda (`react-native-config` / `app.config.ts`)
  i porównujemy hash wprowadzonego kodu.
- Po poprawnym PIN zapisujemy znacznik w `expo-secure-store` /
  `react-native-keychain` z czasem ważności (np. 30 dni), żeby nie pytać przy
  każdym uruchomieniu. Wylogowanie kasuje znacznik.
- Limit prób: 5, potem blokada z narastającym opóźnieniem (30 s, 2 min, 10 min).
  Licznik w bezpiecznym magazynie, nie w stanie React.

**Uczciwa ocena:** PIN w buildzie to bariera wygody, nie zabezpieczenie
kryptograficzne. Każdy z dostępem do APK go wydobędzie. Prawdziwą kontrolą
dostępu do danych są reguły Firestore związane z konkretnym UID.

## Logowanie Google

- `@react-native-google-signin/google-signin` → `idToken` → `firebase.auth()
  .signInWithCredential(GoogleAuthProvider.credential(idToken))`.
- Wymagane: SHA‑1 i SHA‑256 certyfikatu (debug oraz upload key z Play)
  dodane w konsoli Firebase, `google-services.json` w projekcie.
- **`google-services.json` nie trafia do repozytorium** — jest w `.gitignore`,
  a w repo leży `google-services.example.json` z opisem pól.

## Reguły Firestore

Aplikacja jest jednoosobowa, więc reguły mogą być maksymalnie restrykcyjne.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {

    // Tylko właściciel aplikacji. OWNER_UID wstawiamy po pierwszym logowaniu.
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

Firebase Storage (zdjęcia przepisów) dostaje analogiczną regułę na
`users/{uid}/recipes/**`.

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
- Uprawnienia Androida ograniczone do minimum: `CAMERA` (skanowanie),
  `RECORD_AUDIO` (asystent). Prosimy o nie dopiero w momencie użycia funkcji,
  z wyjaśnieniem po polsku.
- Dane wrażliwe zdrowotne (waga, wzrost, wiek) zostają w Firestore użytkownika
  i **nigdy** nie są wysyłane do OpenAI.
- Do OpenAI wysyłamy wyłącznie minimum kontekstu potrzebne dla danego
  przypadku użycia (`06-features/09-ai.md`).
