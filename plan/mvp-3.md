# MVP 3 — Skanowanie i AI

```
Skanowanie kodów kreskowych
AI (zamienniki, propozycje przepisów, modyfikacja przepisu)
```

Cel etapu: znacząco skrócić czas wprowadzania produktów i dodać sugestie AI
w czterech ściśle określonych miejscach.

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
| 4.5 | Zakaz obliczeń przez AI | done | Test/przegląd: żadna ścieżka nie prezentuje liczb pochodzących z odpowiedzi modelu |

---

## Definicja ukończenia etapu

- Wszystkie pozycje `done`.
- Skanowanie działa dla co najmniej 10 realnych produktów z domu.
- Każda funkcja AI degraduje się poprawnie: offline, timeout, błędny schemat,
  przekroczony limit.
- Limit budżetu i alerty ustawione po stronie OpenAI (`docs/08`).
- Wartości odżywcze nigdzie nie pochodzą z AI.
