# MVP 3 — Skanowanie i AI

```
Skanowanie kodów kreskowych
AI (zamienniki, propozycje przepisów, modyfikacja przepisu, OCR etykiety)
```

Cel etapu: znacząco skrócić czas wprowadzania produktów i dodać sugestie AI
w ściśle określonych miejscach.

**Rozszerzenie zakresu:** po ukończeniu etapów 1–4 dodano Etap 5 (OCR etykiety)
— zdjęcie składu na opakowaniu uzupełnia formularz produktu z porównaniem
pól starych/nowych. Uzasadnienie: ten sam model Vision + istniejąca infrastruktura
AI; wyjątek od „AI nie liczy wartości odżywczych" ograniczony do przepisywania
liczb z etykiety (patrz `docs/06-features/09-ai.md` AI #5).

Warunki wstępne: ukończone MVP 1; decyzja D3 (identyfikator modelu OpenAI)
rozstrzygnięta; klucz OpenAI z limitem budżetu skonfigurowany.

---

## Etap 1 — Źródła danych zewnętrznych

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 1.1 | Klient Open Food Facts | done | Pobranie po kodzie kreskowym, własny `User-Agent`, obsługa braku produktu, timeout |
| 1.2 | Mapper OFF → Product | done | Mapowanie pól z `docs/05` (makro, mikro, opakowanie, alergeny, skład), `sodium` z g na mg, `confidence` przy niekompletnych danych; formularz produktu autofill ze skanu; testy na fixtures |
| 1.3 | Klient USDA | done | Wyszukiwanie i pobranie po `fdcId`, klucz z konfiguracji builda |
| 1.4 | Mapper USDA → Product | done | Mapowanie po `nutrientNumber`, zachowanie nazwy angielskiej w `aliases` |
| 1.5 | Resolver źródeł | done | Priorytet: user → katalog → `foodCache` → OFF → USDA (`docs/05`); zapis do cache po pobraniu; testy kolejności |
| 1.6 | Atrybucja źródeł | done | Ekran „Źródła danych" z licencjami (ODbL dla OFF) |

---

## Etap 2 — Skanowanie kodów kreskowych

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 2.1 | Uprawnienie i ekran kamery | done | Prośba o `CAMERA` w momencie użycia, obsługa odmowy, ekran z ramką celowniczą |
| 2.2 | Odczyt EAN‑8/13 | done | ML Kit (VisionCamera code scanner), sygnał zwrotny (wibracja), debouncing wielokrotnych odczytów |
| 2.3 | Ścieżka rozpoznania | done | Kod → katalog → `foodCache` → OFF → ręczne utworzenie; każda ścieżka przetestowana |
| 2.4 | Ręczne wpisanie kodu | done | Fallback dla nieczytelnego kodu |
| 2.5 | Dopisanie kodu do produktu | done | Nowy kod trafia do `product.barcodes`; jeden produkt może mieć wiele kodów |
| 2.6 | Szybkie dodanie do spiżarni | done | Po rozpoznaniu od razu ekran ilości; skanowanie seryjne (kolejny kod bez wychodzenia) |
| 2.7 | Idempotencja create po barcode | done | `getOrCreateByBarcode` + lock double-tap; po create `lastLookup` → catalog; formularz reuse kodu |

---

## Etap 3 — Infrastruktura AI

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 3.1 | Klient AI | done | `aiClient` z timeoutem 12 s, jednym retry, typowanymi błędami; model z jednej stałej konfiguracyjnej |
| 3.2 | Schematy odpowiedzi | done | Schematy `zod` dla 4 przypadków; odpowiedź niezgodna ⇒ odrzucenie + log |
| 3.3 | Limity i audyt | done | Dzienny licznik zapytań w `users/{uid}`, `AiRequestLog` dla każdego wywołania |
| 3.4 | Konfiguracja klucza | done | Klucz ze zmiennej builda, brak w repo, obfuskacja w wariancie produkcyjnym (`docs/11`) |
| 3.5 | UX propozycji AI | done | Etykieta „propozycja AI" na każdej sugestii, wskaźnik postępu, anulowanie, komunikaty błędów z i18n |

---

## Etap 4 — Przypadki użycia AI

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 4.1 | AI #1 — zamiennik | done | Przycisk w trybie Zakupy i przy brakującym składniku; kontekst przepisu i lista produktów ze spiżarni; do 3 propozycji z proporcją zamiany; wybór wiąże zamiennik z pozycją |
| 4.2 | Przeliczenie po zamianie | done | Wartości odżywcze po zamianie liczy silnik aplikacji, nie AI; test potwierdzający |
| 4.3 | AI #3 — propozycje przepisów | done | Osobny przycisk, wyraźnie odróżniony od deterministycznego „Znajdź przepis"; szkic można zapisać przez kreator przepisu |
| 4.4 | AI #4 — modyfikacja przepisu | done | Cel podawany przez użytkownika (np. < 500 kcal na porcję); aplikacja weryfikuje osiągnięcie celu własnym obliczeniem i pokazuje faktyczny wynik |
| 4.5 | Zakaz obliczeń przez AI | done | Test/przegląd: AI #1–#4 nie prezentują liczb z modelu; AI #5 (OCR) to wyjątek dokumentowany — wyłącznie odczyt z etykiety + zatwierdzenie użytkownika |

---

## Etap 5 — OCR etykiety produktu (rozszerzenie)

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 5.1 | Transport multimodalny | done | `aiClient` przyjmuje tablicę obrazów (base64); timeout OCR 20 s / 35 s przy wielu zdjęciach |
| 5.2 | Schemat + prompt OCR | done | Zod bez `validateNoNutrition` (celowy wyjątek); prompt łączy kontekst wielu zdjęć, zakazuje szacowania |
| 5.3 | Use case `scanIngredientLabel` | done | Limit dzienny + audyt; `images[]` + `mergeContext`; testy schematu i multi-image |
| 5.4 | Diff pól produktu | done | Czysta `diffProductFields` + testy; identyczne pomijane, różnice → UI |
| 5.5 | Ekran przeglądu | done | Staging do 5 zdjęć (aparat/galeria multi-select), potem wybór per pole (obecne vs OCR) |
| 5.6 | Integracja z formularzem | done | Przycisk w `Products.Form`; zdjęcia tymczasowe; patch wraca bez nadpisywania `source.provider` |
| 5.7 | OCR + EAN z lodówki | done | FAB aparatu na `Pantry.List`; AI zwraca opcjonalne `barcodes`; walidacja EAN → ScanResult lub Form |
| 5.8 | Błędy OCR + etykiety wielojęzyczne | done | Toast/status przy błędzie API; brak wiecznego spinnera po OCR; prompt: dowolny język → teksty PL |

---

## Definicja ukończenia etapu

- Wszystkie pozycje `done` (w tym Etap 5).
- Skanowanie działa dla co najmniej 10 realnych produktów z domu.
- Każda funkcja AI degraduje się poprawnie: offline, timeout, błędny schemat,
  przekroczony limit.
- Limit budżetu i alerty ustawione po stronie OpenAI (`docs/08`).
- Wartości odżywcze poza AI #5 nigdzie nie pochodzą z AI; AI #5 tylko przepisuje
  z etykiety po zatwierdzeniu użytkownika.
