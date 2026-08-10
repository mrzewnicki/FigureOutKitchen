# Asystent głosowy

## Cel

Nawigacja po aplikacji i wykonywanie akcji głosem, w obie strony: rozpoznawanie
mowy (STT) i czytanie treści (TTS). Kluczowe w kuchni, gdzie ręce są zajęte.

## Architektura

```
Mikrofon → STT (@react-native-voice/voice → yet-another-react-native-voice, pl-PL)
         → normalizacja tekstu (04-domain-algorithms.md §11)
         → parser deterministyczny (src/domain/voice/)
              rozpoznano  → wykonanie intencji
              nie rozpoznano → AI #2 (09-ai.md)
         → brakujące dane? → pytanie doprecyzowujące (dialog wieloturowy)
         → potwierdzenie akcji (TTS + wizualnie)
```

**Parser deterministyczny jest pierwszy.** AI wchodzi tylko wtedy, gdy reguły
zawiodą — to ogranicza koszty, opóźnienie i zależność od sieci.

## Intencje

```ts
type VoiceIntent =
  | 'ADD_PRODUCT'        // „Dodaj mleko 2 litry”
  | 'REMOVE_PRODUCT'     // „Usuń mleko 1 opakowanie”, „Zużyłem masło”
  | 'CHECK_STOCK'        // „Ile mam mąki”
  | 'FIND_RECIPE'        // „Poskładaj z lodówki”, „Co mogę ugotować”
  | 'FIND_SUBSTITUTE'    // „Zamiennik śmietany”
  | 'ADD_TO_SHOPPING'    // „Dodaj mleko do listy zakupów”
  | 'REMOVE_FROM_SHOPPING'
  | 'MARK_PURCHASED'     // „Wziąłem masło”
  | 'NAVIGATE'           // „Włącz Lodówka”, „Pokaż listę zakupów”
  | 'NEXT_STEP'          // „Dalej”
  | 'PREVIOUS_STEP'      // „Cofnij”
  | 'REPEAT_STEP'        // „Powtórz”
  | 'READ_STEP'          // „Przeczytaj krok”
  | 'READ_DESCRIPTION'   // „Przeczytaj opis”
  | 'START_TIMER'
  | 'STOP'               // „Zatrzymaj”, „Anuluj”
  | 'UNKNOWN';
```

Encje: `product`, `quantity`, `unit`, `recipe`, `screen`, `stepNumber`.

## Gramatyka deterministyczna

Wzorce w `src/domain/voice/grammar.ts`, oparte o znormalizowany tekst:

```
ADD_PRODUCT      : (dodaj|wrzuc|kup|mam) <produkt> [<liczba> <jednostka>]
REMOVE_PRODUCT   : (usun|zjadlem|zuzylem|wykorzystalem) <produkt> [<liczba> <jednostka>]
CHECK_STOCK      : (ile mam|czy mam) <produkt>
NAVIGATE         : (wlacz|pokaz|otworz|przejdz do) <ekran>
NEXT_STEP        : (dalej|nastepny|nastepny krok)
PREVIOUS_STEP    : (cofnij|wstecz|poprzedni krok)
MARK_PURCHASED   : (wzialem|kupilem|mam juz) <produkt>
```

Rozpoznawanie liczb obsługuje formy słowne („dwa", „pół", „półtora")
i cyfrowe. Jednostki: mapa synonimów → `Unit`
(`litry|litr|l → l`, `sztuki|sztuka|szt → piece`, `opakowanie|paczka → package`).

Dopasowanie nazwy produktu: `nameNormalized` + `aliases`, z tolerancją
literówek (Levenshtein ≤ 2 dla słów ≥ 5 znaków). Kilka trafień → asystent
pyta, które.

Frazy i synonimy trzymamy w `pl.json` (`voice.commands.*`), nie w kodzie
(`09-localization.md`).

## Mapa nawigacji

Frazy polskie → nazwy tras (angielskie):

```
„lodówka”, „spiżarnia”, „produkty”   → Pantry.List
„przepisy”                            → Recipes.List
„znajdź przepis”, „co ugotować”       → Recipes.Find
„kalendarz”, „plan”                   → Calendar.Week
„lista zakupów”                       → Shopping.ListDetail
„zakupy”                              → Shopping.Mode
„kuchnia”, „sprzęt”                   → Equipment.List
„kalkulator”                          → Calculators.Home
„ustawienia”                          → Settings.Home
```

Mapa mieszka w jednym miejscu (`src/domain/voice/navigationMap.ts`) i musi być
aktualizowana razem z dodaniem nowego ekranu. Parser: `parseCommand` w
`src/domain/voice/`; fallback AI #2: `parseVoiceCommandWithAi`. UI: FAB
`VoiceMicButton` w `MainTabs` (ukryty gdy `voiceAssistantEnabled = false`).

## Dialog wieloturowy

Gdy brakuje danych, asystent pyta, zamiast zgadywać:

```
U: „Dodaj mleko”
A: „Ile mleka?”                 (missingFields: quantity, unit)
U: „Dwa litry”
A: „Dodaję 2 litry mleka. Potwierdzasz?”
U: „Tak”
→ zapis + potwierdzenie
```

Zasady:
- Maksymalnie 2 pytania doprecyzowujące, potem przejście na formularz.
- Akcje **zmieniające dane** wymagają potwierdzenia głosowego lub tapnięcia
  w dymek feedback (gdy `awaitingConfirmation`).
- Frazy potwierdzenia / anulowania: normalizacja STT (`trim`, małe litery,
  strip końcowej interpunkcji) + dopasowanie prefiksu
  (`src/domain/voice/confirmPhrases.ts`): „tak”, „potwierdzam”, „nie”, „anuluj”.
- Gdy dialog czeka na potwierdzenie, inna wypowiedź **nie** startuje nowego
  intentu — asystent ponawia „Potwierdzasz?”.
- Akcje odczytu i nawigacji wykonują się bez potwierdzenia.
- Kontekst dialogu wygasa po 30 s bezczynności.

## TTS

`react-native-tts`, język `pl-PL`. Czytamy:
- opis kroku w trybie gotowania i jego ostrzeżenia,
- opis produktu i jego wartości odżywcze na żądanie,
- pytania doprecyzowujące i potwierdzenia akcji,
- podsumowanie stanu („masz 2 litry mleka").

Wymagania: przerwanie czytania dowolną komendą lub tapnięciem, regulacja
prędkości w ustawieniach, brak czytania, gdy `ttsEnabled = false`.

## Sterowanie nasłuchem

- Przycisk mikrofonu obecny na ekranach obsługujących komendy; ukryty, gdy
  `voiceAssistantEnabled = false`. Umieszczony w `SideActionRail`
  (lewa/prawa wg `controlsSide`), nad paskiem zakładek. Idle: ten sam styl
  co pozostałe FAB-y szyny (`surface` + `outline`); nasłuch: `danger`.
- Tryb domyślny: push‑to‑talk (naciśnij i mów).
- W trybie gotowania opcjonalny nasłuch ciągły z wyraźnym wskaźnikiem
  aktywnego mikrofonu.
- Uprawnienie `RECORD_AUDIO` prosimy dopiero przy pierwszym użyciu,
  z wyjaśnieniem po polsku.

## Informacja zwrotna

Każda komenda daje potrójną odpowiedź: wizualną (transkrypcja + wynik),
dźwiękową (krótki sygnał) i głosową (TTS, jeśli włączony). Nierozpoznana
komenda: „Nie zrozumiałam. Powiedz na przykład: dodaj mleko dwa litry."
Komunikat przy mikrofonie znika po kilku sekundach albo po tapnięciu w dymek;
stany dopytania/potwierdzenia trwają dłużej, ale też da się je zamknąć.

## Stany brzegowe

- Brak silnika STT dla `pl-PL` na urządzeniu → komunikat i podpowiedź
  instalacji pakietu językowego Google.
- Hałas w kuchni → niska pewność rozpoznania; asystent dopytuje zamiast działać.
- Brak sieci → parser deterministyczny działa (STT systemowe bywa offline),
  fallback AI nie; komunikujemy ograniczenie.
- Wyłączony asystent w ustawieniach → żadne nasłuchiwanie nie startuje,
  uprawnienie nie jest używane.
