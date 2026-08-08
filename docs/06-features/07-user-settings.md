# Ustawienia użytkownika

## Model

`UserSettings`, `BalanceRules`, `MealSlotDefinition` — `docs/03-data-model.md`.

## Sekcje ekranu

| Sekcja | Zawartość |
|---|---|
| Profil | Płeć, data urodzenia (lub wiek), waga, wzrost, poziom aktywności |
| Cele żywieniowe | Reguły zbilansowanego posiłku, opcjonalny dzienny cel kcal |
| Plan dnia | Liczba i nazwy slotów posiłków |
| Asystent głosowy | Włącz/wyłącz asystenta, włącz/wyłącz TTS |
| Źródła danych | Atrybucje i informacja o pochodzeniu danych |
| Dane i konto | Konto Google, eksport danych, wylogowanie |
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

Domyślnie 4: śniadanie, obiad, podwieczorek, kolacja. Użytkownik może dodać,
usunąć i przemianować sloty oraz zmienić ich kolejność. Nazwy domyślne przez
i18n (`meals.slot.*`), nazwy własne zapisywane jako `customName`.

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

## Eksport i reset

- Eksport wszystkich danych użytkownika do pliku JSON (udostępnienie przez
  systemowy share sheet).
- Reset danych z podwójnym potwierdzeniem i wpisaniem nazwy aplikacji.
