# Roadmapa

Kolejność etapów wynika ze specyfikacji. Każdy etap ma osobny plan
(`mvp-1.md` … `mvp-4.md`), aktualizowany na bieżąco przy zmianie zakresu.

```
MVP 0  Fundament    → projekt, Firebase, logowanie, PIN, i18n, design system
MVP 1  Podstawa     → Produkty → Lodówka → Przepisy → Kalkulator → Lista zakupów
MVP 2  Planowanie   → Kalendarz → prognoza zużycia → automatyczna lista zakupów
MVP 3  Automatyzacja→ Skanowanie kodów → AI → zamienniki
MVP 4  Głos         → Asystent głosowy → tryb gotowania → TTS
```

MVP 0 nie występuje w specyfikacji, ale jest wydzielony świadomie: bez logowania,
bazy i design systemu żadna funkcja MVP 1 nie może zostać ukończona zgodnie
z definicją „done".

## Zależności

```
MVP 0 ─┬─► MVP 1 ─┬─► MVP 2 ──► (lista zakupów z planu)
       │          └─► MVP 3 (skanowanie, AI)
       └───────────────► MVP 4 (głos, gotowanie)   [wymaga przepisów z MVP 1]
```

Tryb gotowania korzysta z przepisów (MVP 1) i może technicznie powstać
wcześniej niż asystent głosowy, ale specyfikacja łączy je w jednym etapie —
zostawiamy razem, żeby zaprojektować sterowanie głosowe od razu z trybem.

## Decyzje otwarte

| # | Temat | Stan | Termin |
|---|---|---|---|
| D2 | Licencja bazy PZH | **blokada prawna** — trzeba wystąpić o umowę licencyjną i ją przeczytać | przed użyciem danych PZH |
| D3 | Identyfikator modelu OpenAI | **`gpt-4o-mini`** (nadpisanie przez `OPENAI_MODEL` / `appConfig.openAi.model`) | zamknięte |
| D5 | Warunki Google Play dla ścieżki Internal Testing na koncie osobistym | do sprawdzenia w konsoli | przed pierwszą publikacją |
| D7 | Projekt Firebase (`google-services.json`, SHA‑1/SHA‑256, reguły) | **zrobione** — projekt `mypantry-pl-app` (plan Blaze), appka Android, Firestore (`eur3`) + Storage (`europe-west1`) + reguły wdrożone przez CLI/API, logowanie Google włączone w konsoli, reguły przypięte do UID właściciela po pierwszym logowaniu. Zostaje kosmetyka: nazwa aplikacji na ekranie zgody OAuth (Google Cloud Console → OAuth consent screen), bo Google nie udostępnia publicznego API do zmiany tego pola dla projektów spoza organizacji Workspace | — |

## Decyzje podjęte

- **D1 — toolchain: React Native CLI** (nie Expo). Build lokalnie przez Gradle.
- **D4 — `applicationId`: `pl.mypantry.app`.**
- **D6 — klucz OpenAI bezpośrednio w kliencie**, mitygacje w `docs/08-security-and-auth.md`.
- **Ścieżka projektu musi być w ASCII** — Android Gradle Plugin odrzuca znaki
  narodowe. Projekt przeniesiony z `MojaSpiżarnia` do `MojaSpizarnia`
  (`docs/02-architecture.md`).
- Nazwa wyświetlana: **Rozgryzamy Kuchnie**; EN: **Figure Out Kitchen**;
  kod: **FigureOutKitchen**; UI po polsku, kod po angielsku.
  `applicationId` pozostaje `pl.mypantry.app` (D4).
- Rozdzielenie `Product` (katalog) od `InventoryItem` (stan) — `docs/03-data-model.md`.
- Kolejność zużycia FEFO.
- Prognoza zużycia jako chronologiczna symulacja, nie podział proporcjonalny.
- „Znajdź przepis" deterministyczne; AI proponuje wyłącznie przepisy spoza bazy.
- Wszystkie kalkulacje w `src/domain/`, czyste i testowane.

## Zasady prowadzenia planu

1. Plan etapu jest listą **funkcji**, nie plików. Funkcja = coś, co użytkownik
   może zrobić od początku do końca.
2. Po ukończeniu funkcji: aktualizacja statusu w pliku etapu + propozycja commitu.
3. Zmiana zakresu w trakcie: aktualizacja pliku etapu w tym samym commicie,
   z krótką notatką dlaczego.
4. Nie zaczynamy kolejnego etapu, dopóki poprzedni nie jest w całości `done`
   albo świadomie nie przeniesiemy pozycji do backlogu (z notatką).

## Backlog (poza MVP 1–4)

- Statystyki zużycia i marnowania żywności na podstawie `InventoryTransaction`.
- Import przepisów z linku lub zdjęcia.
- Widżet na ekran główny z listą zakupów.
- Powiadomienia o kończących się terminach ważności.
- Eksport planu tygodnia do PDF.
- Integracja EFSA.
