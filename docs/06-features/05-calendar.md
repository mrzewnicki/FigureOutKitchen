# Kalendarz (Calendar / Meal Planning)

## Cel

Zaplanowanie dnia pod kątem żywienia: użytkownik ustala liczbę posiłków
i przypisuje do nich przepisy lub pojedyncze produkty. Kalendarz jest wejściem
dla prognozy zużycia i automatycznej listy zakupów.

## Model

`PlannedMeal`, `PlannedMealEntry`, `MealSlotDefinition` — `docs/03-data-model.md`.
Liczba, nazwy i opcjonalne godziny slotów pochodzą z `UserSettings.mealSlots`
(ustawienie „Plan dnia”). Widok dnia pokazuje te sloty w kolejności planu.

## Ekrany

| Ekran | Trasa | Zawartość |
|---|---|---|
| Widok tygodnia | `Calendar.Week` | Pionowa lista 7 dni (telefon), karty ze statusem dostępności, drag po long-press, powtórz ubiegły tydzień, CTA do listy z planu |
| Widok dnia | `Calendar.Day` | Sloty z ustawień, sumy kcal/makro, bilans, cel kaloryczny, braki z ilościami, kopiuj/wklej dzień |
| Edycja posiłku | `Calendar.MealEdit` | Przepis (+ porcje) / produkt (+ ilość), statusy, przenieś/kopiuj, zużycie przy `cooked` |

## Oznaczenia dostępności

Wynik prognozy (`04-domain-algorithms.md` §7) mapuje się na kolor karty:

| Status | Kolor | Znaczenie |
|---|---|---|
| `covered` | zielony/neutralny | wszystkie produkty będą dostępne w tym dniu |
| `missing` | **czerwony** | w tym dniu zabraknie co najmniej jednego produktu |
| `unknown` | szary z ikoną info | składniki bez powiązanego produktu lub bez danych konwersji |

Karta `missing` po tapnięciu pokazuje listę braków z ilościami i przyciskiem
„Dodaj do listy zakupów".

## Prognoza zużycia w czasie — sedno funkcji

Przykład ze specyfikacji, który musi działać:

```
Stan: 2 bułki
Poniedziałek, śniadanie: 2 bułki   → covered   (zostaje 0)
Wtorek, śniadanie:       2 bułki   → missing   (brakuje 2)
```

Kluczowa właściwość: symulacja idzie **chronologicznie**, więc wcześniejszy
posiłek ma pierwszeństwo do zapasu. Nie rozdzielamy zapasu proporcjonalnie.

Posiłki oznaczone `cooked` są pomijane w symulacji — ich zużycie zostało już
zapisane jako transakcja w spiżarni. Dzięki temu prognoza nie liczy zużycia
dwa razy.

## Bilans posiłku i dnia

- Suma kcal i makro posiłku: `mealNutrition` (`§3`).
- Ocena wg reguł użytkownika: `macroBalance` (`§4`), prezentowana jako
  `NutritionBar` z zakresami docelowymi.
- Widok dnia pokazuje sumę dzienną i porównanie z `dailyKcalTarget`, jeśli
  ustawiony.
- Gdy `coverage < 1` (brak danych dla części składników), pokazujemy wartość
  jako niepełną — nigdy jako pewną.

## Porcje i resztki

Przepis ugotowany na X porcji, z których zjadamy jedną: pozostałe porcje można
przypisać do innych dni/posiłków. Taki wpis ma `fromLeftoverOfMealId` i:
- **nie** generuje zapotrzebowania na produkty (zostały policzone przy oryginale),
- liczy się normalnie do kalorii i makro,
- znika, jeśli posiłek źródłowy zostanie usunięty (z ostrzeżeniem).

## Interakcje

- Przeciąganie posiłku między dniami/slotami (drag & drop) z natychmiastowym
  przeliczeniem prognozy.
- Kopiowanie dnia lub tygodnia („powtórz ubiegły tydzień").
- Szybkie dodanie z listy przepisów `READY` (wykonalne przy obecnym stanie).
- Oznaczenie posiłku jako `cooked` / `skipped`; `cooked` proponuje odjęcie
  składników ze spiżarni.

## Wydajność

Prognoza liczona dla widocznego zakresu + 7 dni bufora, w `useMemo` na
zmaterializowanym stanie (stan spiżarni + posiłki + przepisy + produkty).
Przeliczenie po każdej zmianie planu lub stanu spiżarni.

## Stany brzegowe

- Posiłek z przepisem zawierającym składniki `freeText` → status `unknown`,
  z podpowiedzią powiązania składnika z produktem.
- Zmiana liczby slotów w ustawieniach nie usuwa istniejących posiłków —
  sloty poza zakresem pokazujemy jako „poza planem" z możliwością przeniesienia.
- Planowanie wstecz (przeszłe daty) dozwolone, ale nie wchodzi do prognozy
  ani do listy zakupów.
