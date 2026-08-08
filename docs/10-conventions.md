# 10 — Konwencje pracy

## Język

- Kod, nazwy plików, typy, funkcje, klucze i18n, komunikaty commitów, nazwy
  tras: **angielski**.
- Treści widoczne dla użytkownika: **polski**, wyłącznie przez i18n.
- Dokumentacja w `docs/` i `plan/`: **polski** (czyta ją użytkownik).

## Nazewnictwo

```
Komponenty i typy      PascalCase        ProductCard, InventoryItem
Funkcje i zmienne      camelCase         computeRecipeNutrition
Stałe                  UPPER_SNAKE       DEFAULT_SERVINGS
Pliki komponentów      PascalCase.tsx    ProductCard.tsx
Pliki pozostałe        camelCase.ts      unitConverter.ts
Testy                  *.test.ts         unitConverter.test.ts
Hooki                  useXxx            useInventory
Repozytoria            XxxRepository     RecipeRepository
```

Nazwy domenowe biorą się ze słownika w `01-product-overview.md` — nie tworzymy
synonimów (`pantry` vs `fridge` vs `storage` dla tego samego pojęcia).

## TypeScript

- `strict: true`, `noUncheckedIndexedAccess: true`, brak `any`.
  Dla danych z sieci używamy `unknown` + walidacji (`zod`).
- Modele domenowe są niemutowalne (`readonly`), funkcje zwracają nowe obiekty.
- Błędy domenowe jako typy wyniku (`Result<T, E>`) tam, gdzie błąd jest
  spodziewany (konwersja jednostek), wyjątki tam, gdzie nie jest.

## Struktura kodu

- `src/domain/` bez importów z React, Firebase, `react-native`.
- Komponent nie liczy — wywołuje funkcję z `domain`.
- Jeden plik = jeden eksport główny.
- Maksymalnie ~200 linii na komponent; większe dzielimy.

## Testy

- Obowiązkowe testy jednostkowe dla wszystkiego w `src/domain/`.
  Każdy algorytm z `04-domain-algorithms.md` ma plik testowy o tej samej nazwie.
- Testy komponentów dla ekranów z logiką warunkową (kolorowanie kart,
  stany puste).
- Testy reguł Firestore i Storage w emulatorze przy każdej zmianie reguł:
  `npm run test:rules` (pliki w `firebase/tests/`, wymaga Javy — patrz
  `docs/12-firebase-setup.md`).
- Uruchomienie: `npm test`. Przed commitem funkcji: `npm run check`
  (typecheck + lint + testy), a po zmianie reguł dodatkowo `npm run test:rules`.

## Git

- Gałąź: **`master`**, praca bezpośrednio na niej (zgodnie ze specyfikacją).
- Commit po **każdej ukończonej funkcji z planu** — nie po każdym pliku
  i nie raz na tydzień.
- **Agent nigdy nie commituje bez zgody użytkownika.** Proponuje treść
  i czeka na potwierdzenie.

### Format commitu

```
<typ>(<obszar>): <opis w trybie dokonanym> [MVP<n>]
```

Typy: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `style`.

Obszary: `inventory`, `products`, `recipes`, `cooking`, `calendar`, `shopping`,
`settings`, `calculators`, `ai`, `voice`, `auth`, `ui`, `data`, `domain`,
`i18n`, `build`.

Przykłady:

```
feat(inventory): dodawanie produktu z wyborem jednostki i daty ważności [MVP1]
feat(domain): algorytm prognozy zużycia produktów w czasie [MVP2]
fix(shopping): zaokrąglanie ilości w górę do pełnych opakowań [MVP1]
docs(plan): aktualizacja zakresu MVP 2 po zmianie modelu planowania
```

Treść commitu nie zawiera wzmianek o narzędziach AI ani o Cursorze.

## Definition of Done dla funkcji z planu

1. Logika domenowa w `src/domain/` z testami.
2. Warstwa danych (repozytorium) z mapowaniem i walidacją.
3. UI zgodny z `07-ui-ux.md`, wszystkie teksty przez i18n.
4. Stany: ładowanie, pusty, błąd, offline.
5. `npm test`, `tsc --noEmit`, `lint` bez błędów.
6. Zaktualizowane `docs/` i `plan/`, jeśli zakres się zmienił.
7. Zaproponowany commit i zgoda użytkownika.

## Aktualizacja dokumentacji

Zmiana zachowania ⇒ aktualizacja odpowiedniego dokumentu **w tym samym
commicie**. Rozbieżność między `docs/` a kodem traktujemy jak błąd.
