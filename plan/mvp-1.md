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
| 0.2 | Projekt Firebase | **in progress** | Zrobione (przez Firebase CLI + API): projekt `mypantry-pl-app` (plan **Blaze**), appka Android `pl.mypantry.app` + SHA-1/SHA-256 (debug), `google-services.json` poza repo (`google-services.example.json` w repo), Firestore (`eur3`) i Storage (`europe-west1`) włączone, `firebase/firestore.rules`, `firebase/storage.rules`, `firebase/firestore.indexes.json` wdrożone, reguły przypięte do realnego UID właściciela (zapis i odczyt działają). Zostaje: testy reguł w emulatorze (`@firebase/rules-unit-testing`) |
| 0.3 | Bramka PIN | **done** | `src/domain/auth/pinPolicy.ts` (hash sha256, limit 5 prób, blokady 30 s / 2 min / 10 min, sesja 30 dni) + 22 testy, ekran PIN, stan w Keychain |
| 0.4 | Logowanie Google | **done** | `useAuthStore` z realnym `GoogleSignin.signIn()` → `signInWithCredential()`, nasłuch `onAuthStateChanged`, ekran logowania z obsługą błędu/anulowania, wylogowanie (Firebase + Google), zweryfikowane na emulatorze (ekran logowania Google się otwiera). Nazwa aplikacji na ekranie zgody OAuth pozostaje osobnym manualnym krokiem w konsoli — patrz `docs/08-security-and-auth.md` |
| 0.5 | i18n | **done** | i18next + `pl.json`, konwencja kluczy, pluralizacja PL, typowanie kluczy, reguła lintera na literały w JSX |
| 0.6 | Design system | **in progress** | Zrobione: tokeny, motyw jasny/ciemny, `Screen`, `AppBar`, `Text`, `Button`, `Card`, `ListItem`, `EmptyState`, `Chip`, `TextField`, `Badge`, `QuantityInput`. Zostaje: `Sheet`, `NutritionBar`, `Skeleton`, `Toast` |
| 0.7 | Nawigacja | **done** | Root (PIN → logowanie → zakładki), 5 zakładek z ikonami, stabilne nazwy tras w `src/app/navigation/routes.ts` |

Uwaga do 0.6: `Sheet` nie powstał, bo dodawanie pozycji do spiżarni zrobiliśmy
jako pełny ekran w stosie nawigacji — formularz ma kilka sekcji i w arkuszu
byłby ciasny. `Sheet` doczeka funkcji, która faktycznie go potrzebuje.

**Commity:** po każdej pozycji, np.
`chore(build): inicjalizacja projektu React Native z TypeScript [MVP1]`

---

## Etap 1 — Produkty (katalog)

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 1.1 | Model i repozytorium produktów | **done** | Typy w `src/domain/types/`, kodeki z walidacją `zod` (`src/data/codecs/`) + 23 testy mapperów, repozytorium na modularnym API Firestore z nasłuchem `onSnapshot` |
| 1.2 | Normalizacja i wyszukiwanie | **done** | `normalize()` z jawną mapą polskich diakrytyków (`ł` i `ą` nie rozkładają się przez NFD), `matchByName`: dokładne → prefiks → zawieranie → Levenshtein z limitem; 17 testów |
| 1.3 | Lista produktów | **done** | `ProductListScreen`: `FlatList`, wyszukiwarka, filtr kategorii (tylko kategorie faktycznie użyte), przełącznik archiwum, stan pusty z akcją |
| 1.4 | Dodanie / edycja produktu | **done** | `ProductFormScreen`: nazwa, marka, aliasy, kategoria, jednostka domyślna, dane konwersji (gęstość, gramatura sztuki, opakowanie), wartości odżywcze z etykiety, `source.provider='user'` |
| 1.5 | Archiwizacja produktu | **done** | Usuwania nie ma wcale — jedyną operacją jest archiwum, a produkt używany w spiżarni informuje o tym wprost w formularzu |

---

## Etap 2 — Lodówka

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 2.1 | Konwersja jednostek (domain) | **done** | `toCanonical`, `convert`, `fromCanonical` wg `docs/04 §1`; 25 testów, w tym opakowanie bez definicji, brak gęstości, sztuki↔gramy, ilość ujemna, zero, bardzo duże liczby |
| 2.2 | Model spiżarni i repozytorium | **done** | `InventoryItem` + `InventoryTransaction`, `canonical` liczone przy zapisie, partia i wpis historii w jednym `writeBatch` |
| 2.3 | Dodanie pozycji do spiżarni | **done** | `AddInventoryItemScreen`: wybór z katalogu lub utworzenie produktu w miejscu, `QuantityInput`, termin z podpowiedziami, miejsce, notatka; transakcja `ADD` |
| 2.4 | Lista spiżarni ze stanem | **done** | Grupowanie po produkcie i suma `canonical` (`docs/04 §5`), filtry „kończy się termin" i „po terminie", jawne zgłaszanie partii nieprzeliczalnych |
| 2.5 | Zużycie i korekta (FEFO) | **done** | Zużycie: `planConsumption` zdejmuje wg FEFO i zwraca plan, repozytorium wykonuje go wsadowo; 15 testów (wiele partii, częściowe zużycie, niedobór, partie nieprzeliczalne). Korekta: `EditInventoryItemScreen` (dotknięcie partii na ekranie produktu) zmienia ilość, termin, miejsce i notatkę; `updateInventoryItem` dopisuje `ADJUST` tylko przy realnej zmianie ilości, a wyczyszczone pola usuwa z dokumentu (`deleteField`). „Wyrzuć całą partię" tworzy `DISCARD` |
| 2.6 | Historia produktu | **done** | `PantryProductScreen` pokazuje transakcje malejąco po `occurredAt` z indeksu `productId + occurredAt` |
| 2.7 | Terminy ważności | **done** | `expiryInfo`: `warning` ≤ 3 dni, `expired` od dnia po terminie (dzień terminu jest jeszcze dobry), akcja „Wyrzuć" tworzy `DISCARD` |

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
