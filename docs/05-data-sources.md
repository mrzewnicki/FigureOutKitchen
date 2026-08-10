# 05 — Źródła danych żywieniowych

Aplikacja nie generuje danych odżywczych. Każdy `Product` niesie `source`
(`DataSourceRef`) mówiące, skąd pochodzą wartości.

## Priorytet rozstrzygania

```
1. Dane wprowadzone/poprawione przez użytkownika  (provider='user')      — zawsze wygrywają
2. Lokalny katalog produktów (users/{uid}/products)                      — pierwszy odczyt
3. Współdzielony cache foodCache/                                        — drugi odczyt
4. Open Food Facts   (produkt markowy, kod kreskowy)
5. PZH               (produkt generyczny, dane polskie)
6. USDA FoodData Central (produkt generyczny, brak w PZH)
7. EFSA              (uzupełnienie europejskie)
```

Reguła twarda: **zawsze najpierw własna baza, sieć tylko przy braku danych.**
Każde pobranie z sieci zapisuje wynik do `foodCache` i do produktu użytkownika.

## Open Food Facts

- **Rola:** produkty markowe, wyszukiwanie po kodzie kreskowym (EAN‑8/13).
- **API:** `https://world.openfoodfacts.org/api/v2/product/{barcode}.json`
  (przy wyszukiwaniu tekstowym: `/api/v2/search`).
- **Licencja:** dane pod ODbL, zdjęcia pod CC‑BY‑SA. Wymaga podania atrybucji
  w aplikacji (ekran „O aplikacji" / „Źródła danych").
- **Wymagania techniczne:** własny, opisowy `User-Agent`
  (`FigureOutKitchen/{version} (kontakt)`) oraz `X-User-Agent` (Android/RN
  często nadpisuje `User-Agent`), rozsądny rate limiting, obsługa braku produktu
  (`status: 0` **oraz** HTTP 404 z ciałem JSON — OFF v2). Odpowiedź ograniczamy
  parametrem `fields`, żeby uniknąć ogromnych payloadów na komórce.
- **Jakość:** dane są crowdsourcowane. Mapujemy tylko pola z sekcji `nutriments`
  w przeliczeniu na 100 g/ml; przy niekompletnych danych ustawiamy
  `source.confidence = 'medium' | 'low'` i pokazujemy użytkownikowi prośbę
  o weryfikację. Brak `product_name` **nie** blokuje skanu — używamy marki,
  skróconej nazwy albo samego kodu EAN jako nazwy roboczej.
- **Mapowanie pól:**

| OFF | `Product` / `NutritionFacts` |
|---|---|
| `product_name_pl` / `product_name` | `name` |
| `brands` | `brand` |
| `categories_tags` | `category` (heurystyka) |
| `quantity` / `product_quantity` + `product_quantity_unit` | `measurement.package` |
| `allergens_tags` | `allergens` (bez prefiksu `en:`/`pl:`) |
| `ingredients_text_pl` / `ingredients_text` | `ingredientsText` |
| `energy-kcal_100g` | `kcal` |
| `proteins_100g` | `protein` |
| `fat_100g` | `fat` |
| `saturated-fat_100g` | `saturatedFat` |
| `carbohydrates_100g` | `carbs` |
| `sugars_100g` | `sugars` |
| `fiber_100g` | `fiber` |
| `salt_100g` | `salt` |
| `sodium_100g` (g) | `sodium` (mg, ×1000) |
| `calcium_100g`, `iron_100g`, `vitamin-c_100g`, … | `nutrition.micro` |

Formularz produktu (`Products.Form`) po skanie automatycznie wypełnia
wszystkie powyższe pola, o ile źródło je zwróciło.

## USDA FoodData Central

- **Rola:** produkty generyczne (surowce), gdy brak danych polskich.
- **API:** `https://api.nal.usda.gov/fdc/v1/foods/search` oraz `/food/{fdcId}`,
  klucz API wymagany (darmowy, limit ~1000 zapytań/h).
- **Licencja:** dane w domenie publicznej (US Government Work); atrybucja mile
  widziana, nie jest wymagana prawnie.
- **Uwaga:** nazwy są angielskie. Przy zapisie do katalogu ustawiamy nazwę
  polską wpisaną przez użytkownika i zapamiętujemy oryginał w `aliases`.
- **Mapowanie:** identyfikatory składników odżywczych (`nutrientNumber`):
  `208` energia (kcal), `203` białko, `204` tłuszcz, `205` węglowodany,
  `291` błonnik, `269` cukry, `606` tłuszcze nasycone, `307` sód.

## PZH — Tabele wartości odżywczej produktów

- **Rola:** referencja dla produktów polskich i generycznych; najlepsze
  dopasowanie do polskich nazw i realiów.
- **Format:** plik `.XLSX` udostępniany **na podstawie umowy licencyjnej**.
- **BLOKER PRAWNY:** przed jakimkolwiek wykorzystaniem trzeba uzyskać i przeczytać
  licencję. Do tego czasu **nie umieszczamy danych PZH w repozytorium ani w
  aplikacji.** Zadanie do wykonania przed MVP 1 (patrz `plan/roadmap.md`).
- **Planowana integracja (po uzyskaniu licencji):** offline’owy import XLSX →
  znormalizowany JSON → paczka w assetach lub kolekcja `foodCache`.
  Import jest procesem deweloperskim (skrypt w `tools/`), nie funkcją aplikacji.
- Źródło informacji: <https://www.pzh.gov.pl/uslugi/tabele-wartosci-odzywczej-produktow/baza-danych-wersja-pelna/>

## EFSA — europejska baza składu żywności

- **Rola:** uzupełnienie dla produktów nieobecnych w PZH i USDA
  (~28 tys. pozycji, agregat z kilkunastu baz krajowych).
- **Dostęp:** brak wygodnego publicznego API; realistycznie import zbiorczy.
- **Priorytet:** najniższy; wchodzi dopiero, gdy pozostałe źródła zawiodą.
  Nie planujemy go w MVP 1–3.

## Warstwa integracji w kodzie

```
src/services/food/
  openFoodFactsClient.ts
  usdaClient.ts
  foodSourceResolver.ts    # implementuje priorytet powyżej (testowalny)
  lookupByBarcode.ts       # wiring runtime: store + Firestore foodCache
  barcode.ts               # normalizacja / checksum EAN‑8/13
  mappers/                 # OFF/USDA -> ProductDraft (czyste funkcje, testowalne)
  fixtures/                # przykładowe odpowiedzi OFF do testów
```

`foodSourceResolver` / `lookupProductByBarcode` są jedynymi punktami, z których
korzystają ekrany. Zwracają `ResolvedFoodProduct` z informacją, które źródło
odpowiedziało. Trafienia sieciowe zapisujemy w kolekcji `foodCache/{provider}_{externalId}`.

Ekran atrybucji: `Settings.DataSources` (`settings.dataSources.*`).

## Asystowane wprowadzanie z etykiety (OCR / AI #5)

Oprócz OFF/USDA użytkownik może zrobić zdjęcie składu na opakowaniu
w formularzu produktu. OpenAI Vision odczytuje widoczne pola (nazwa, marka,
skład, alergeny, makro/mikro, opakowanie) — **wyłącznie przepisanie**, bez
szacowania. Zdjęcie jest tymczasowe (base64 → API), nie trafia do Storage.
Porównanie z bieżącym stanem formularza i wybór per pole: użytkownik zatwierdza
wartości przed zapisem. Po zatwierdzeniu wartości traktujemy jak dane
użytkownika (`source.provider` nie zmienia się na `ai_assisted` przez OCR —
pozostaje `'user'` lub wcześniejsze źródło katalogu). Szczegóły:
`docs/06-features/09-ai.md` AI #5.

## Obsługa braków i konfliktów

- Brak danych w żadnym źródle → produkt zapisujemy **bez** `nutrition`,
  z `source.provider='user'`. Aplikacja działa dalej; kalkulacje raportują
  obniżone `coverage`.
- Konflikt (użytkownik poprawia wartość z OFF) → nadpisujemy `nutrition`
  i ustawiamy `source.provider='user'`, zachowując poprzednie źródło w
  `notes` lub polu historycznym.
- Dane niepełne z sieci nigdy nie nadpisują pełnych danych użytkownika.
- Konflikt OCR vs istniejące pole → użytkownik wybiera źródło na
  `Products.IngredientScan`; niezaznaczone różnice nie nadpisują formularza.

## Atrybucja w aplikacji

Ekran „Ustawienia → Źródła danych" musi wymieniać: Open Food Facts (ODbL),
USDA FoodData Central, oraz — po wyjaśnieniu licencji — PZH i EFSA.
Teksty przez i18n (`settings.dataSources.*`).
