# Lista zakupów i tryb Zakupy

Dwie fazy tej samej funkcji:
**Lista zakupów** = planowanie, **Zakupy** = realizacja w sklepie.

## Model

`ShoppingList`, `ShoppingListItem` — `docs/03-data-model.md`.
Status listy: `draft` → `shopping` → `done`.

---

## Faza 1: Lista zakupów

### Generowanie

Wejście: zakres dat z kalendarza, stan spiżarni, przepisy „zawsze gotowe".
Algorytm: `04-domain-algorithms.md` §9. UI: trasa `Shopping.FromPlan`
(`ShoppingFromPlanScreen`) — także z kalendarza i listy zakupów.

```
1. forecast(range) → braki z podziałem na posiłki
2. alwaysReadyRequirements() → braki dla przepisów „Zawsze gotowy” (1 porcja)
3. agregacja po productId, zaokrąglenie w górę do jednostki zakupowej
4. zapis ShoppingList ze statusem 'draft', polem `range` i `generatedAt`
```

Domain: `generateShoppingItemsFromPlan` / `mergeRegeneratedItems`.

Każda pozycja zapamiętuje **źródła** (`sources`) — z jakich posiłków/przepisów
wynika. To jest podstawa grupowania „po daniach".

Zaokrąglanie zawsze w górę: pełne opakowania tam, gdzie zdefiniowano rozmiar
opakowania; sztuki do pełnych sztuk; masa/objętość do 10 g / 10 ml.

Podsumowanie przed zapisem: liczba posiłków `covered` / `missing` oraz liczba
pozycji do kupienia.

### Prognoza w czasie

Ta sama zasada co w kalendarzu: 2 bułki w spiżarni, po 2 na poniedziałek
i wtorek ⇒ na liście zakupów pojawiają się **2 bułki** (brak dotyczy wtorku),
a nie 4.

### Grupowanie

Przełącznik w nagłówku:
- **Po kategoriach** — nabiał, pieczywo, warzywa, owoce, mięso… (kolejność
  kategorii odpowiada typowemu układowi sklepu),
- **Po daniach** — pozycje pod nagłówkiem przepisu/posiłku, który je wygenerował.
  Pozycja użyta w kilku daniach pojawia się w każdej grupie z odpowiednią
  częścią ilości, a suma jest widoczna w nagłówku pozycji.

### Edycja ręczna

- Dodanie pozycji spoza planu (produkt z katalogu lub tekst) — FAB „+” w
  `SideActionRail` na ekranie szczegółu. Pozycja tekstowa: wybór kategorii
  (jak w katalogu produktów) do grupowania na liście. Wpisując nazwę,
  użytkownik dostaje podpowiedzi z katalogu (`matchByName`). Wybór podpowiedzi
  wiąże pozycję z produktem.
- Wiersz pozycji: ikona kategorii (ukryta dla `other`) po stronie szyny,
  ikona zapisu (zielona = z katalogu, szara = tekst), skrócona nazwa,
  edycja po stronie przeciwnej do szyny. Rekord może zachodzić na strefę
  szyny. Dotknięcie rekordu (poza edycją) odznacza kupione — delikatne
  zielone tło `rgba`. Długie przytrzymanie otwiera menu: zamiennik AI, usuń.
  Źródło `manual` nie jest pokazywane w wierszu. Nagłówek jest zwarty: nazwa
  listy w AppBar (edycja ołówkiem), chipy grupowania i licznik w jednym rzędzie.
- Zmiana ilości, usunięcie pozycji.
- Regeneracja listy zachowuje pozycje dodane ręcznie i stan odznaczeń.

### „Zawsze gotowy"

Dla każdego przepisu z `isAlwaysReady` sprawdzamy, czy po realizacji planu
zostaną składniki na **1 porcję**. Braki trafiają na listę ze źródłem
`always_ready` i są wizualnie odróżnione (inna etykieta), żeby użytkownik
wiedział, że to rezerwa, a nie element planu.

---

## Faza 2: Tryb Zakupy

Uruchamiany przyciskiem „Idę na zakupy" — status listy zmienia się na `shopping`.

### Wymagania UX

- Duże obszary dotyku, jedna kolumna, wysoki kontrast.
- Odznaczenie pozycji: przekreślenie + wygaszenie, pozycja zjeżdża na dół grupy.
- Licznik postępu („12 z 20") i suma pozostałych pozycji.
- Blokada wygaszania ekranu.
- Działa offline — sklep to złe miejsce na brak zasięgu.

### Zamienniki z AI (MVP 3)

Przy pozycji przycisk **„Szukaj zamiennika z AI"**.

```
Kontekst wysyłany do AI:
  - nazwa brakującego produktu i ilość
  - nazwa przepisu, dla którego produkt jest potrzebny (jeśli źródłem jest posiłek)
  - rola w przepisie (opis składnika), jeśli jest
Odpowiedź: 1–3 propozycje zamienników z krótkim uzasadnieniem i proporcją zamiany
```

Użytkownik wybiera propozycję → pozycja dostaje `substitution.suggestedName`.
Jeśli zamiennik istnieje w katalogu, można go od razu powiązać
(`acceptedProductId`). **AI nie przelicza wartości odżywczych** — po zamianie
przeliczenie robi silnik kalkulacji na podstawie danych wybranego produktu.

Szczegóły promptu i schematu odpowiedzi: `09-ai.md`.

### Zakończenie zakupów

```
„Zakończ zakupy” →
  dla każdej odznaczonej pozycji z katalogu:
     InventoryItem (nowa partia) + InventoryTransaction(type='PURCHASE')
  pozycje nieodznaczone oraz tekstowe: zostają na liście
  status listy → 'done'
```

Ekran podsumowania pozwala skorygować faktycznie kupione ilości przed zapisem
do spiżarni (w sklepie często bierze się inne opakowanie niż planowane).
Odznaczenie: tap w rekord na liście (zielone tło), bez osobnego checkboxa.

### Asystent głosowy (MVP 4)

„Dodaj mleko", „Wziąłem masło", „Usuń chleb", „Co jeszcze zostało".
Szczegóły: `10-voice-assistant.md`.

---

## Stany brzegowe

- Pozycja `freeText` (składnik bez produktu) — trafia na listę, ale po zakupach
  wymaga wskazania lub utworzenia produktu, żeby wejść do spiżarni.
- Zmiana planu w kalendarzu po wygenerowaniu listy → baner na szczegółach listy
  (`isShoppingListStale`) i regeneracja z podglądem różnic
  (dodane / usunięte / ręczne zachowane).
- Dwie listy jednocześnie w statusie `shopping` — niedozwolone.
