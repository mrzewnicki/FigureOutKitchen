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
| 0.2 | Projekt Firebase | **done** | Przez Firebase CLI + API: projekt `mypantry-pl-app` (plan **Blaze**), appka Android `pl.mypantry.app` + SHA-1/SHA-256 (debug), `google-services.json` poza repo (`google-services.example.json` w repo), Firestore (`eur3`) i Storage (`europe-west1`) włączone, `firebase/firestore.rules`, `firebase/storage.rules`, `firebase/firestore.indexes.json` wdrożone, reguły przypięte do realnego UID właściciela (zapis i odczyt działają), testy reguł w emulatorze (`npm run test:rules`, 17 testów Firestore i Storage) |
| 0.3 | Bramka PIN | **done** | 4-cyfrowy PIN opcjonalny, ustawiany w ustawieniach (hash w Keychain); `pinPolicy` + bramka + sesja 30 dni; bez hardkodu w buildzie |
| 0.4 | Logowanie Google | **done** | `useAuthStore` z realnym `GoogleSignin.signIn()` → `signInWithCredential()`, nasłuch `onAuthStateChanged`, ekran logowania z obsługą błędu/anulowania, wylogowanie (Firebase + Google), zweryfikowane na emulatorze (ekran logowania Google się otwiera). Nazwa aplikacji na ekranie zgody OAuth pozostaje osobnym manualnym krokiem w konsoli — patrz `docs/08-security-and-auth.md` |
| 0.5 | i18n | **done** | i18next + `pl.json`, konwencja kluczy, pluralizacja PL (polyfill `@formatjs/intl-pluralrules` — Hermes nie ma `Intl.PluralRules`, bez niego formy `_one/_few/_many` w ogóle się nie rozwiązywały), typowanie kluczy, reguła lintera na literały w JSX |
| 0.6 | Design system | **done** | Tokeny, motyw jasny/ciemny, `Screen`, `AppBar`, `Text`, `Button`, `Card`, `ListItem`, `EmptyState`, `Chip`, `TextField`, `Badge`, `QuantityInput`, `Sheet`, `NutritionBar`, `Skeleton`, `Toast` (`ToastProvider` w `App.tsx`) |
| 0.7 | Nawigacja | **done** | Root (PIN → logowanie → zakładki), 5 zakładek z ikonami, stosy `RecipesStack`, `ShoppingStack`, `MoreStack`, stabilne nazwy tras w `src/app/navigation/routes.ts` |

Uwaga do 0.6: `Sheet` powstał dopiero przy wyborze produktu z katalogu
(`ProductPickerSheet`) — formularze wieloczęściowe zostają pełnym ekranem
w stosie nawigacji, bo w arkuszu byłyby ciasne.

**Commity:** po każdej pozycji, np.
`chore(build): inicjalizacja projektu React Native z TypeScript [MVP1]`

---

## Etap 1 — Produkty (katalog)

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 1.1 | Model i repozytorium produktów | **done** | Typy w `src/domain/types/`, kodeki z walidacją `zod` (`src/data/codecs/`) + 23 testy mapperów, repozytorium na modularnym API Firestore z nasłuchem `onSnapshot` |
| 1.2 | Normalizacja i wyszukiwanie | **done** | `normalize()` z jawną mapą polskich diakrytyków (`ł` i `ą` nie rozkładają się przez NFD), `matchByName`: dokładne → prefiks → zawieranie → Levenshtein z limitem; 17 testów |
| 1.3 | Lista produktów | **done** | `ProductListScreen`: `FlatList`, wyszukiwarka, filtr kategorii (tylko kategorie faktycznie użyte), ikony kategorii (Lucide) na lewo od nazwy, przełącznik archiwum, stan pusty z akcją |
| 1.4 | Dodanie / edycja produktu | **done** | `ProductFormScreen`: kreator kroków (podstawy + opcjonalne przeliczenia/odżywcze/mikro z checkami + dodatki); zapis bez wchodzenia w opcjonalne; nazwa, marka, aliasy, kategoria, jednostka, `source.provider='user'` |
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
| 3.1 | Model i repozytorium przepisów | **done** | `Recipe` ze składnikami i krokami osadzonymi, kodek `zod` (8 testów), `validateRecipeDraft` (14 testów), repozytorium na modularnym API z `onSnapshot` |
| 3.2 | Kreator przepisu | **done** | `RecipeFormScreen`: 4 kroki (podstawy → składniki → kroki → sprzęt/notatki), szkic nowego przepisu w `AsyncStorage` (`useRecipeDraftStorage`), przywracanie po przerwaniu |
| 3.3 | Kroki przepisu | **done** | `StepEditor`: dodawanie, edycja, przenoszenie w górę/dół z przenumerowaniem, czas, sprzęt kroku, notatki (porada / sugestia / ostrzeżenie) |
| 3.4 | Przepisy bazowe i kompozycja | **done** | `expandRecipe` z wykrywaniem cykli i limitem głębokości 3, skalowanie porcji; 11 testów |
| 3.5 | Oznaczenia | **done** | `Ulubiony` i `Zawsze gotowy` na liście i w szczególe (`setRecipeFlags`), filtry na liście: ulubione, zawsze gotowe, szybkie |
| 3.6 | Zdjęcia przepisu | **done** | `react-native-image-picker` (galeria lub aparat ze zgodą `CAMERA`, skalowanie do 1600 px i jakość 0.8 przed uploadem), upload do `users/{uid}/recipes/{recipeId}/{photoId}.jpg`, miniatury z cache adresów w pamięci, usuwanie pojedynczego zdjęcia i sprzątanie plików po skasowaniu przepisu; reguły Storage rozszerzone o `allow delete` (17 testów w emulatorze); zweryfikowane na emulatorze: galeria, aparat, usunięcie |
| 3.7 | Sprzęt kuchenny | **done** | CRUD `Equipment`, zestaw startowy do dodania jednym przyciskiem, lista grupowana po kategorii, powiązanie z przepisem i krokiem |
| 3.8 | Lista i szczegół przepisu | **done** | `RecipeListScreen` z wyszukiwarką i filtrami, `RecipeDetailScreen` ze składnikami, stanem posiadania, przepisami bazowymi, krokami, sprzętem i notatkami |
| 3.9 | Znajdź przepis | **done** | `matchRecipe`/`matchRecipes` wg `docs/04 §6`, kubełki READY / ALMOST / NOT_AVAILABLE, przycisk „Mało brakuje do tych dań", ranking; 15 testów |

---

## Etap 4 — Kalkulator

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 4.1 | Ustawienia użytkownika | **done** | `SettingsScreen`: grupy Dieta / Aplikacja; Zapisz z ikoną tylko gdy `isDirty`; źródła danych jako ListItem; PIN osobno; profil, reguły posiłku, grupowanie zakupów |
| 4.2 | Kalkulacje odżywcze (domain) | **done** | `productNutrition` (8 testów) i `recipeNutrition` z `coverage` (7 testów) wg `docs/04 §2–3`, braki danych zgłaszane jawnie |
| 4.3 | Bilans makro | **done** | `macroBalance` wg `§4`, statusy balanced / near / unbalanced, rozbieżność kcal z etykiety; 11 testów |
| 4.4 | Wartości odżywcze w przepisie | **done** | `NutritionSummary` na porcję z `NutritionBar` i pokryciem danych, cache w dokumencie przepisu z `inputsHash` (`useRecipeNutrition`) |
| 4.5 | Ekran kalkulatorów | **done** | `CalculatorsScreen`: produkt, przepis, posiłek złożony, jednostki, zapotrzebowanie (BMI/BMR/TDEE, 9 testów) z zastrzeżeniem i przeniesieniem TDEE do celu dziennego |

---

## Etap 5 — Lista zakupów (ręczna)

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 5.1 | Model listy zakupów | **done** | `ShoppingList` z osadzonymi pozycjami i statusami (szkic / zakupy / zrobione), repozytorium z `onSnapshot` |
| 5.2 | Lista ręczna | **done** | `ShoppingListDetailScreen`: dodawanie z katalogu (`ProductPickerSheet`) lub jako tekst, edycja ilości i jednostki, usuwanie |
| 5.3 | Braki dla wybranych przepisów | **done** | `ShoppingFromRecipesScreen`: wybór przepisów i liczby porcji → `computeRequirements` wobec stanu spiżarni → pozycje listy (13 testów) |
| 5.4 | Zaokrąglanie do jednostek zakupowych | **done** | `roundUpToPurchasable` wg `docs/04 §9`; 10 testów (opakowania, sztuki, masa) |
| 5.5 | Grupowanie | **done** | Przełącznik po kategoriach / po daniach, kolejność kategorii jak w sklepie, ustawienie domyślne w profilu |
| 5.6 | Odznaczanie i zakończenie | **done** | Odznaczanie pozycji, `FinishShoppingScreen` → korekta ilości, terminu i miejsca przed zapisem, nowe partie w spiżarni z transakcjami `PURCHASE` |
| 5.7 | „Zawsze gotowy" | **done** | Sprawdzenie składników na 1 porcję (`docs/04 §8`), pozycje ze źródłem `always_ready` odróżnione znacznikiem na liście |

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
