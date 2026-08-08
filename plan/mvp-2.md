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
| 1.1 | Sloty posiłków w ustawieniach | todo | Liczba, nazwy (domyślne z i18n + własne), kolejność; zmiana nie kasuje istniejących posiłków |
| 1.2 | Model planu i repozytorium | todo | `PlannedMeal` z `PlannedMealEntry`, indeks `date asc, slotIndex asc` |
| 1.3 | Widok tygodnia | todo | 7 dni, karty posiłków, nawigacja tygodniami, wskazanie dnia bieżącego |
| 1.4 | Widok dnia | todo | Sloty, sumy kcal i makro dnia, ocena bilansu, porównanie z celem kalorycznym |
| 1.5 | Edycja posiłku | todo | Dodanie przepisu (z liczbą porcji) lub produktu (z ilością), usuwanie wpisów |
| 1.6 | Przenoszenie i kopiowanie | todo | Drag & drop między dniami/slotami, kopiowanie dnia i tygodnia |
| 1.7 | Statusy posiłku | todo | `planned` / `cooked` / `skipped`; `cooked` proponuje odjęcie składników ze spiżarni |

---

## Etap 2 — Prognoza zużycia

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 2.1 | Algorytm prognozy (domain) | todo | `forecast()` wg `docs/04 §7`: symulacja chronologiczna, `perMeal`, `shortages`, `balanceTimeline` |
| 2.2 | Testy scenariusza z bułkami | todo | 2 bułki w stanie, po 2 w pon. i wt. ⇒ pon. `covered`, wt. `missing` z brakiem 2; test jest obowiązkowy i nazwany wprost |
| 2.3 | Pominięcie posiłków `cooked` | todo | Posiłek ugotowany nie konsumuje zapasu ponownie; test na podwójne liczenie |
| 2.4 | Składniki nieustalone | todo | Brak `productId` lub błąd konwersji ⇒ status `unknown`, nie fałszuje wyniku |
| 2.5 | Oznaczanie kart w kalendarzu | todo | Czerwona karta wtedy i tylko wtedy, gdy `missing`; szara dla `unknown`; szczegół pokazuje braki z ilościami |
| 2.6 | Rezerwa „Zawsze gotowy" | todo | `alwaysReadyRequirements` liczone po prognozie (`docs/04 §8`) |
| 2.7 | Wydajność | todo | Przeliczenie widocznego zakresu + 7 dni w `useMemo`; brak zauważalnego opóźnienia przy 100 posiłkach |

---

## Etap 3 — Automatyczna lista zakupów

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 3.1 | Generowanie z zakresu dat | todo | Wybór zakresu → `forecast` + `alwaysReady` → agregacja → `ShoppingList` (`docs/04 §9`) |
| 3.2 | Źródła pozycji | todo | Każda pozycja pamięta, z jakich posiłków/przepisów wynika; grupowanie „po daniach" działa na tych danych |
| 3.3 | Regeneracja listy | todo | Zachowanie pozycji dodanych ręcznie i stanu odznaczeń; podgląd różnic |
| 3.4 | Wykrywanie nieaktualności | todo | Zmiana planu po wygenerowaniu ⇒ baner „plan się zmienił, odśwież listę" |
| 3.5 | Porcje nadmiarowe | todo | Przeniesienie porcji na inny dzień (`fromLeftoverOfMealId`) nie generuje ponownego zapotrzebowania; test |
| 3.6 | Podsumowanie planu | todo | Ile posiłków pokrytych, ile braków, ile pozycji do kupienia |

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
