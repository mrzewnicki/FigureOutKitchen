# MVP 4 — Głos i gotowanie

```
Asystent głosowy
Tryb gotowania
TTS
```

Cel etapu: obsługa aplikacji bez rąk — prowadzenie po krokach przepisu,
komendy głosowe i czytanie treści.

Warunki wstępne: ukończone MVP 1 (przepisy) i MVP 3 (fallback AI dla komend).

---

## Etap 1 — Tryb gotowania

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 1.1 | Sesja gotowania | done | Start z przepisu, wybór liczby porcji, stan sesji przetrwa restart aplikacji |
| 1.2 | Ekran kroku | done | Duża typografia, postęp, porady/ostrzeżenia, składniki i sprzęt kroku, blokada wygaszania ekranu |
| 1.3 | Nawigacja po krokach | done | Przyciski i gest swipe, animacja slide, przegląd wszystkich kroków |
| 1.4 | Skalowanie ilości | done | Ilości w krokach przeliczone na wybraną liczbę porcji (obliczenia w `domain`) |
| 1.5 | Kroki z przepisów bazowych | done | Wplecione w kolejności, z etykietą pochodzenia |
| 1.6 | Minutnik | done | Uruchamiany dla kroków z czasem, powiadomienie lokalne i dźwięk |
| 1.7 | Zakończenie sesji | done | Propozycja odjęcia składników (transakcje `CONSUME`), oznaczenie `PlannedMeal` jako `cooked`, obsługa porcji nadmiarowych |

---

## Etap 2 — Rozpoznawanie mowy

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 2.1 | Warstwa STT | done | `@react-native-voice/voice` → alias `yet-another-react-native-voice@4` (TurboModule / New Arch), `pl-PL`, uprawnienie `RECORD_AUDIO` przy pierwszym użyciu, obsługa braku pakietu językowego |
| 2.2 | Parser deterministyczny | done | Gramatyka z `docs/06-features/10-voice-assistant.md`, liczebniki słowne i cyfrowe, mapa jednostek; testy dla każdej intencji |
| 2.3 | Dopasowanie produktu | done | `nameNormalized` + `aliases` + tolerancja literówek; wiele trafień ⇒ pytanie „które?" |
| 2.4 | Fallback AI (AI #2) | done | Wywołanie tylko przy nierozpoznanej komendzie; `intent` spoza listy odrzucany; `confidence < 0.7` ⇒ dopytanie |
| 2.5 | Dialog wieloturowy | done | Maks. 2 pytania doprecyzowujące, potem formularz; kontekst wygasa po 30 s |
| 2.6 | Potwierdzenia akcji | done | `confirmPhrases` (STT-tolerant); tap w dymek = confirm; inna wypowiedź nie startuje nowego intentu; odczyt/nawigacja bez confirm |

---

## Etap 3 — Akcje głosowe w funkcjach

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 3.1 | Lodówka | done | „Dodaj mleko 2 litry", „Usuń mleko 1 opakowanie", „Ile mam mąki" |
| 3.2 | Nawigacja | done | „Włącz Lodówka", „Pokaż listę zakupów" i pozostałe wpisy z mapy nawigacji |
| 3.3 | Lista zakupów | done | „Dodaj mleko", „Usuń chleb", „Co jeszcze zostało" |
| 3.4 | Tryb Zakupy | done | „Wziąłem masło" oznacza pozycję jako kupioną |
| 3.5 | Tryb gotowania | done | „Dalej", „Cofnij", „Powtórz", „Przeczytaj krok", „Zatrzymaj"; opcjonalny nasłuch ciągły z widocznym wskaźnikiem |
| 3.6 | Zamiennik głosem | done | „Zamiennik śmietany" uruchamia AI #1 z kontekstem bieżącego przepisu |

---

## Etap 4 — TTS

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 4.1 | Warstwa TTS | done | `react-native-tts`, `pl-PL`, regulacja prędkości, przerwanie czytania komendą lub tapnięciem |
| 4.2 | Czytanie kroków | done | Opis kroku + ostrzeżenia w trybie gotowania |
| 4.3 | Czytanie opisów produktów | done | Nazwa, stan, wartości odżywcze na żądanie |
| 4.4 | Potwierdzenia głosowe | done | Pytania doprecyzowujące i potwierdzenia akcji czytane, gdy TTS włączony |

---

## Etap 5 — Ustawienia i wyłączenie

| # | Funkcja | Status | Kryteria akceptacji |
|---|---|---|---|
| 5.1 | Główny przełącznik asystenta | done | Wyłączenie ukrywa wszystkie przyciski mikrofonu i nie inicjuje nasłuchu ani uprawnienia |
| 5.2 | Przełącznik TTS | done | Niezależny od STT |
| 5.3 | Ustawienia dodatkowe | done | Prędkość mowy, nasłuch ciągły w trybie gotowania |

---

## Definicja ukończenia etapu

- Wszystkie pozycje `done`.
- Test w realnych warunkach: ugotowanie jednego dania od startu sesji do
  odjęcia składników, sterując wyłącznie głosem.
- Test w hałasie: nierozpoznana komenda kończy się dopytaniem, nigdy błędną akcją.
- Wyłączenie asystenta w ustawieniach całkowicie usuwa go z interfejsu.
