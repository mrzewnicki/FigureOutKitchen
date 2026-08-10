# Ustawienia użytkownika

## Model

`UserSettings`, `BalanceRules`, `MealSlotDefinition` — `docs/03-data-model.md`.

## Sekcje ekranu

Ekran ustawień ma rozwijane sekcje (domyślnie zwinięte), żeby skrócić scroll:

| Sekcja | Zawartość |
|---|---|
| Profil | Płeć, data urodzenia, waga, wzrost, poziom aktywności, strona przycisków akcji (lewa/prawa) |
| Posiłki | Reguły zbilansowanego posiłku, opcjonalny dzienny cel kcal |
| Plan dnia | Liczba posiłków dziennie, nazwy slotów, opcjonalna godzina spożycia |
| Lista zakupów | Domyślne grupowanie list |
| Asystent głosowy | Włącz/wyłącz asystenta, TTS, prędkość mowy, ciągły nasłuch w gotowaniu |
| Źródła danych | Atrybucje i informacja o pochodzeniu danych |
| Dane i konto | Konto Google, eksport danych, wylogowanie (z potwierdzeniem) |
| O aplikacji | Wersja, licencje bibliotek |

## Reguły zbilansowanego posiłku

Użytkownik definiuje procentowy udział kalorii z makroskładników. Domyślnie
(zgodnie ze specyfikacją):

```
Białko        20–30 % kcal
Węglowodany   40–50 % kcal
Tłuszcze      20–30 % kcal
```

Interfejs: trzy suwaki zakresowe z podglądem na przykładowym posiłku
(natychmiastowa informacja zwrotna, czy przykład mieści się w regułach).

Walidacja:
- `minPct <= maxPct` dla każdego makro,
- suma `minPct` ≤ 100 i suma `maxPct` ≥ 100 — inaczej żaden posiłek nie może
  być zbilansowany; pokazujemy ostrzeżenie zamiast blokady,
- wartości 0–100.

Reguły są używane przez: kalendarz (ocena posiłku i dnia), przepisy (ocena
porcji), kalkulatory.

## Sloty posiłków

Liczba posiłków dziennie (1–8) definiuje plan dnia w kalendarzu. Domyślnie 4:
śniadanie, obiad, podwieczorek, kolacja. Użytkownik ustawia liczbę, nazwy
i kolejność. Rodzaj posiłku wybiera przez `SelectField` + sheet
(`meals.slot.*`); nazwa własna (`customName`) pojawia się po wyborze
„Własna nazwa”.

Każdy slot może mieć opcjonalną godzinę spożycia (`timeOfDay`, format `HH:mm`).
Godzina jest podpowiedzią w kalendarzu; brak godziny jest dozwolony.

Zmiana liczby slotów nie kasuje istniejących posiłków (`05-calendar.md`).

## Asystent głosowy

- **Główny przełącznik** wyłączający całą funkcję (wymóg specyfikacji).
  Wyłączenie ukrywa przyciski mikrofonu we wszystkich ekranach i zwalnia
  uprawnienie do mikrofonu.
- Osobny przełącznik TTS (czytanie kroków i opisów).
- Ustawienia dodatkowe: prędkość mowy, czy nasłuch w trybie gotowania ma być
  ciągły.

## Dane profilowe a obliczenia

Waga, wzrost, wiek i płeć zasilają kalkulatory BMI/BMR/TDEE
(`04-domain-algorithms.md` §10). Są to **sugestie**, nie zalecenia medyczne —
UI musi to jasno komunikować, a wyliczony TDEE nie staje się automatycznie
celem kalorycznym; użytkownik musi go jawnie zatwierdzić.

Dane profilowe **nigdy** nie są wysyłane do OpenAI.

## Strona przycisków akcji

`controlsSide: 'left' | 'right'` (domyślnie `right`) steruje szyną
`SideActionRail` — grupuje FAB-y (asystent głosowy i kolejne przyciski
globalne) przy wybranej krawędzi, zawsze **nad** dolnym paskiem zakładek
i systemowym safe area.

## Eksport i reset

- Eksport wszystkich danych użytkownika do pliku JSON (udostępnienie przez
  systemowy share sheet).
- Reset danych z podwójnym potwierdzeniem i wpisaniem nazwy aplikacji.
