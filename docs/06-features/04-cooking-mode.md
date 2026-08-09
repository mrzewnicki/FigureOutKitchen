# Gotowanie (Cooking Mode)

## Cel

Tryb pełnoekranowy uruchamiany z przepisu, prowadzący użytkownika krok po kroku.

## Wejście i wyjście

```
Recipes.Detail → „Gotuj” → wybór liczby porcji → Cooking.Session
Cooking.Session → zakończenie → podsumowanie → (opcjonalnie) odjęcie składników ze spiżarni
```

Sesja gotowania jest stanem lokalnym (nie dokumentem w Firestore), ale przetrwa
zabicie aplikacji dzięki zapisowi w pamięci trwałej (`AsyncStorage`):
`{ recipeId, servings, currentStep, startedAt }`.

## Ekran sesji

```
┌──────────────────────────────────────┐
│ Nazwa przepisu           Krok 3 / 8  │
│ ────────────────────────  progress   │
│                                      │
│  Opis kroku dużą czcionką            │
│                                      │
│  ⚠ Ostrzeżenie / 💡 Porada           │
│                                      │
│  Składniki tego kroku (skalowane)    │
│  Sprzęt: 🔪 nóż, 🍳 patelnia         │
│                                      │
│  [ Wstecz ]   [ Dalej ]   [ ⏱ minutnik ] │
└──────────────────────────────────────┘
```

Wymagania:
- Blokada wygaszania ekranu przez cały czas sesji (`@sayem314/react-native-keep-awake`).
- Duża typografia (≥ 20 sp dla opisu kroku), wysoki kontrast.
- Przejście między krokami gestem swipe i przyciskami, animacja poziomego slide.
- Minutnik uruchamiany dla kroków z `durationMinutes`; powiadomienie lokalne
  i sygnał dźwiękowy po upływie czasu.
- Ekran przeglądu wszystkich kroków (lista) dostępny jednym tapnięciem.

## Skalowanie

Wszystkie ilości w krokach prezentowane są w przeliczeniu na wybraną liczbę
porcji. Skalowanie liczy `domain`, nie ekran.

## Zakończenie sesji

Podsumowanie proponuje:
1. **Odjęcie zużytych składników ze spiżarni** — checkbox przy każdym składniku,
   domyślnie zaznaczone dla składników powiązanych z produktami.
   Zapis: `InventoryTransaction(type='CONSUME', reason={kind:'recipe', refId})`.
2. Oznaczenie powiązanego `PlannedMeal` jako `cooked` (jeśli sesję uruchomiono
   z kalendarza) — zapobiega podwójnemu liczeniu zużycia w prognozie.
3. Zapis porcji nadmiarowych jako „na później" (propozycja przeniesienia na
   inny dzień w kalendarzu).

Odjęcie ze spiżarni jest **jawnym potwierdzeniem użytkownika**, nigdy nie
dzieje się automatycznie.

## Asystent głosowy (MVP 4)

Komendy w trybie gotowania: „Dalej", „Cofnij", „Powtórz", „Przeczytaj krok",
„Ile porcji", „Zatrzymaj". Asystent czyta opis kroku i ostrzeżenia przez TTS.
Szczegóły: `10-voice-assistant.md`.

W trybie gotowania nasłuch może być ciągły (ręce zajęte) — z widocznym
wskaźnikiem aktywnego mikrofonu i możliwością szybkiego wyłączenia.

## Stany brzegowe

- Przepis z bazami: kroki bazowe są wpleciane przed własnymi, z etykietą
  pochodzenia w nagłówku kroku.
- Brak składnika w spiżarni nie blokuje gotowania — pokazujemy ostrzeżenie
  i ewentualnie przycisk „Szukaj zamiennika z AI" (MVP 3).
- Telefon obrócony poziomo: układ dostosowany, tekst nadal czytelny.
