# MVP 1 — Podstawa

```
Produkty → Lodówka → Przepisy → Kalkulator → Lista zakupów
```

Cel etapu: użytkownik może wprowadzić swoje produkty, zapisać przepisy,
sprawdzić wartości odżywcze i ręcznie wygenerować listę zakupów dla wybranych
przepisów — bez kalendarza, bez AI, bez skanowania i bez głosu.

Legenda statusu: `todo` / `in progress` / `done`.

---

## Etap 0 — Fundament (warunek wstępny)

| # | Funkcja | Status | Zakres |
|---|---|---|---|
| 0.1 | Inicjalizacja projektu | **done** | RN 0.86.2 + TypeScript strict, ESLint (czystość `src/domain`, kontrola literałów i18n), Prettier, Jest z aliasem `@/`, struktura `src/` z `docs/02-architecture.md`, `minSdkVersion 28`, `applicationId pl.mypantry.app`, build debug potwierdzony |
| 0.2 | Projekt Firebase | **blocked (D7)** | Projekt, aplikacja Android, `google-services.json` poza repo, Firestore + Storage, reguły z `docs/08` + testy reguł w emulatorze |
| 0.3 | Bramka PIN | **done** | `src/domain/auth/pinPolicy.ts` (hash sha256, limit 5 prób, blokady 30 s / 2 min / 10 min, sesja 30 dni) + 22 testy, ekran PIN, stan w Keychain |
| 0.4 | Logowanie Google | **blocked (D7)** | Google Sign-In → Firebase Auth, ekran logowania, wylogowanie, obsługa anulowania |
| 0.5 | i18n | **done** | i18next + `pl.json`, konwencja kluczy, pluralizacja PL, typowanie kluczy, reguła lintera na literały w JSX |
| 0.6 | Design system | **in progress** | Zrobione: tokeny, motyw jasny/ciemny, `Screen`, `AppBar`, `Text`, `Button`, `Card`, `ListItem`, `EmptyState`, `Chip`, `TextField`. Zostaje: `Sheet`, `QuantityInput` (wymaga typu `Unit` z kroku 2.1), `NutritionBar`, `Skeleton`, `Toast` |
| 0.7 | Nawigacja | **done** | Root (PIN → logowanie → zakładki), 5 zakładek z ikonami, stabilne nazwy tras w `src/app/navigation/routes.ts` |

Uwaga do 0.6: `QuantityInput` przeniesiony do etapu 2, bo zależy od typu `Unit`
i danych konwersji produktu. `Sheet` powstanie razem z pierwszym ekranem, który
go potrzebuje (dodawanie pozycji do spiżarni).

**Commity:** po każdej pozycji, np.
`chore(build): inicjalizacja projektu React Native z TypeScript [MVP1]`

---

## Etap 1 — Produkty (katalog)

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 1.1 | Model i repozytorium produktów | todo | Typy z `docs/03`, `ProductRepository` (CRUD + wyszukiwanie po `nameNormalized`), walidacja `zod`, testy mapperów |
| 1.2 | Normalizacja i wyszukiwanie | todo | `normalize()` z polskimi diakrytykami (testy dla `ł`, `ą`, `ż`), dopasowanie: dokładne → prefiks → zawieranie → Levenshtein |
| 1.3 | Lista produktów | todo | Wirtualizowana lista, wyszukiwarka, filtr kategorii, stan pusty |
| 1.4 | Dodanie / edycja produktu | todo | Nazwa, kategoria, jednostka domyślna, dane konwersji (gęstość, gramatura sztuki, opakowanie), wartości odżywcze ręcznie, `source.provider='user'` |
| 1.5 | Archiwizacja produktu | todo | Blokada usunięcia używanego produktu, propozycja `isArchived` |

---

## Etap 2 — Lodówka

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 2.1 | Konwersja jednostek (domain) | todo | `toCanonical`, `convert` wg `docs/04 §1`; testy: kg→g, l→ml, opakowanie bez definicji, brak gęstości, sztuki→gramy |
| 2.2 | Model spiżarni i repozytorium | todo | `InventoryItem` + `InventoryTransaction`, zapis `canonical` przy zapisie |
| 2.3 | Dodanie pozycji do spiżarni | todo | Wybór/utworzenie produktu, `QuantityInput`, data ważności, miejsce; transakcja `ADD` |
| 2.4 | Lista spiżarni ze stanem | todo | Grupowanie po produkcie, suma stanu (`docs/04 §5`), filtry, sekcja „kończy się termin" |
| 2.5 | Zużycie i korekta (FEFO) | todo | `consume()` zdejmuje z partii FEFO, tworzy transakcje; testy: wiele partii, częściowe zużycie, niedobór |
| 2.6 | Historia produktu | todo | Chronologiczna lista transakcji z powodem |
| 2.7 | Terminy ważności | todo | Oznaczenia `warning` (≤3 dni) i `danger` (po terminie), akcja „wyrzuć" → transakcja `DISCARD` |

---

## Etap 3 — Przepisy

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 3.1 | Model i repozytorium przepisów | todo | `Recipe` ze składnikami i krokami osadzonymi, walidacja |
| 3.2 | Kreator przepisu | todo | 4 kroki (podstawy → składniki → kroki → sprzęt/notatki), szkic zapisywany lokalnie |
| 3.3 | Kroki przepisu | todo | Dodawanie, edycja, zmiana kolejności, przenumerowanie, notatki typu porada/ostrzeżenie |
| 3.4 | Przepisy bazowe i kompozycja | todo | `baseRecipeIds`, `expandRecipe`, wykrywanie cykli, limit głębokości 3; testy |
| 3.5 | Oznaczenia | todo | `Ulubiony`, `Zawsze gotowy`, filtry na liście |
| 3.6 | Zdjęcia przepisu | todo | Upload do Storage, kompresja, miniatury, usuwanie |
| 3.7 | Sprzęt kuchenny | todo | CRUD `Equipment`, zestaw startowy do zaznaczenia, powiązanie z przepisem |
| 3.8 | Lista i szczegół przepisu | todo | Wyszukiwarka, filtry (tagi, czas, ulubione), szczegół ze składnikami i stanem posiadania |
| 3.9 | Znajdź przepis | todo | Algorytm `docs/04 §6`, kubełki READY / ALMOST / NOT_AVAILABLE, przycisk „Mało brakuje do tych dań", ranking; testy dla każdego kubełka |

---

## Etap 4 — Kalkulator

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 4.1 | Ustawienia użytkownika | todo | Profil, reguły zbilansowanego posiłku (domyślnie 20–30/40–50/20–30), walidacja zakresów |
| 4.2 | Kalkulacje odżywcze (domain) | todo | `productNutrition`, `recipeNutrition`, `servingNutrition` wg `docs/04 §2–3`; testy z brakami danych i `coverage` |
| 4.3 | Bilans makro | todo | `macroBalance` wg `§4`, statusy balanced/near/unbalanced, obsługa rozbieżności kcal z etykiety |
| 4.4 | Wartości odżywcze w przepisie | todo | Prezentacja na porcję i całość, `NutritionBar`, informacja o pokryciu danych, cache z `inputsHash` |
| 4.5 | Ekran kalkulatorów | todo | Zakładki: produkt, przepis, posiłek złożony, jednostki, zapotrzebowanie (BMI/BMR/TDEE) z zastrzeżeniem |

---

## Etap 5 — Lista zakupów (ręczna)

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 5.1 | Model listy zakupów | todo | `ShoppingList` z osadzonymi pozycjami, statusy |
| 5.2 | Lista ręczna | todo | Dodawanie pozycji z katalogu lub jako tekst, edycja ilości, usuwanie |
| 5.3 | Braki dla wybranych przepisów | todo | Wybór przepisów + liczby porcji → wyliczenie braków wobec stanu spiżarni → pozycje listy |
| 5.4 | Zaokrąglanie do jednostek zakupowych | todo | `roundUpToPurchasable` wg `docs/04 §9`; testy: opakowania, sztuki, masa |
| 5.5 | Grupowanie | todo | Przełącznik: po kategoriach / po daniach; kolejność kategorii jak w sklepie |
| 5.6 | Odznaczanie i zakończenie | todo | Odznaczanie pozycji, „Zakończ zakupy" → nowe partie w spiżarni + transakcje `PURCHASE`, korekta ilości przed zapisem |
| 5.7 | „Zawsze gotowy" | todo | Sprawdzenie składników na 1 porcję (`docs/04 §8`), pozycje ze źródłem `always_ready` odróżnione wizualnie |

---

## Definicja ukończenia etapu

- Wszystkie pozycje `done`.
- `npm test`, `tsc --noEmit`, `lint` bez błędów; algorytmy z `docs/04 §1–6, §8–9` pokryte testami.
- Scenariusz end-to-end przechodzi ręcznie:
  PIN → logowanie → dodanie 10 produktów → dodanie 3 przepisów →
  „Znajdź przepis" pokazuje poprawne kubełki → kalkulator liczy porcję →
  lista zakupów zawiera braki dla wybranego przepisu → zakończenie zakupów
  zwiększa stan spiżarni.
- Dokumentacja zgodna z kodem.
