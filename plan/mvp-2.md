# MVP 2 — Planowanie

```
Kalendarz → prognozowanie zużycia → automatyczna lista zakupów
```

Cel etapu: użytkownik planuje posiłki w kalendarzu, aplikacja przewiduje
zużycie produktów w czasie i generuje listę zakupów dla wybranego zakresu dat.

Wymaga ukończonego MVP 1 (produkty, spiżarnia, przepisy, kalkulacje, lista zakupów).

---

## Etap 1 — Kalendarz

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 1.1 | Sloty posiłków w ustawieniach | **done** | Liczba posiłków dziennie (1–8), nazwy i18n/`customName`, opcjonalna `timeOfDay`; zmiana nie kasuje `plannedMeals` |
| 1.2 | Model planu i repozytorium | **done** | Typy `PlannedMeal`/`PlannedMealEntry`, kodek + testy, repozytorium z `orderBy date, slotIndex` (i wariant zakresu), store + subskrypcja w `useDataSubscriptions` |
| 1.3 | Widok tygodnia | **done** | Pionowa lista 7 dni, karty posiłków, nawigacja ±7, wyróżnienie dziś, CTA do listy z planu |
| 1.4 | Widok dnia | **done** | Sloty, sumy kcal/makro, bilans, porównanie z `dailyKcalTarget`, sloty poza planem |
| 1.5 | Edycja posiłku | **done** | Przepis (+ porcje) / produkt (+ ilość), usuwanie wpisów, notatka |
| 1.6 | Przenoszenie i kopiowanie | **done** | Gest przeciągania (long-press + pan) w tygodniu; arkusz Przenieś/Kopiuj; kopiuj dzień; powtórz ubiegły tydzień |
| 1.7 | Statusy posiłku | **done** | `planned` / `cooked` / `skipped`; przy `cooked` propozycja odjęcia składników; ostrzeżenie przy leftover |

---

## Etap 2 — Prognoza zużycia

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 2.1 | Algorytm prognozy (domain) | **done** | `forecast()` wg `docs/04 §7`: symulacja chronologiczna, `perMeal`, `shortages`, `balanceTimeline` |
| 2.2 | Testy scenariusza z bułkami | **done** | 2 bułki w stanie, po 2 w pon. i wt. ⇒ pon. `covered`, wt. `missing` z brakiem 2; test jest obowiązkowy i nazwany wprost |
| 2.3 | Pominięcie posiłków `cooked` | **done** | Posiłek ugotowany nie konsumuje zapasu ponownie; test na podwójne liczenie |
| 2.4 | Składniki nieustalone | **done** | Brak `productId` lub błąd konwersji ⇒ status `unknown`, nie fałszuje wyniku |
| 2.5 | Oznaczanie kart w kalendarzu | **done** | Czerwona = `missing`, szara/`info` = `unknown`, zielona = `covered`; szczegóły braków z ilościami + CTA |
| 2.6 | Rezerwa „Zawsze gotowy" | **done** | `alwaysReadyRequirements` liczone po prognozie (`docs/04 §8`) |
| 2.7 | Wydajność | **done** | `useMealForecast`: widoczny zakres + 7 dni w `useMemo` |

---

## Etap 3 — Automatyczna lista zakupów

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 3.1 | Generowanie z zakresu dat | **done** | `ShoppingFromPlanScreen`: zakres → `forecast` + `alwaysReady` → `ShoppingList` z `range` |
| 3.2 | Źródła pozycji | **done** | `sources.kind = meal` / `always_ready`; grupowanie „po daniach” działa |
| 3.3 | Regeneracja listy | **done** | `mergeRegeneratedItems` + podgląd różnic; ręczne i odznaczenia zachowane |
| 3.4 | Wykrywanie nieaktualności | **done** | Baner na szczegółach listy gdy plan zmienił się po `generatedAt` |
| 3.5 | Porcje nadmiarowe | **done** | `fromLeftoverOfMealId` bez ponownego zapotrzebowania — test domain |
| 3.6 | Podsumowanie planu | **done** | Pokryte / braki / pozycje do kupienia na ekranie generowania |

---

## Definicja ukończenia etapu

- Wszystkie pozycje `done`.
- Testy prognozy pokrywają: kolejność chronologiczną, wiele posiłków tego samego
  dnia, posiłki `cooked`, resztki, składniki `unknown`, zakres bez planu.
- Scenariusz end-to-end:
  zaplanowanie tygodnia → karty z brakami są czerwone →
  wygenerowanie listy zakupów dla tygodnia → lista zawiera dokładnie braki
  (nie całe zapotrzebowanie) → zakończenie zakupów → karty przestają być czerwone.
- Dokumentacja (`docs/06-features/05-calendar.md`, `06-shopping.md`) zgodna z kodem.
