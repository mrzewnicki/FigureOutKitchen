# Lodówka (Inventory)

Nazwa w UI: **Lodówka**. W kodzie: `inventory` / `pantry`.
Mimo nazwy przechowuje wszystkie produkty spożywcze — także makarony, przetwory,
produkty z zamrażarki i szafki.

## Cel

Utrzymać wiarygodny obraz tego, co użytkownik faktycznie posiada. Ten stan jest
wejściem dla: „Poskładaj z lodówki", kalendarza, prognozy zużycia i listy zakupów.

## Modele

`Product`, `InventoryItem`, `InventoryTransaction` — `docs/03-data-model.md`.

Rozdzielenie produktu (definicji) od pozycji (posiadanej ilości) jest
fundamentalne: jedno mleko w katalogu, trzy kartony o różnych datach ważności
w spiżarni.

## Ekrany

| Ekran | Trasa | Zawartość |
|---|---|---|
| Lista spiżarni | `Pantry.List` | Pozycje pogrupowane po produkcie, z sumą stanu; wyszukiwarka; filtry: kategoria, miejsce przechowywania, „kończy się termin" |
| Szczegół produktu | `Pantry.ProductDetail` | Wartości odżywcze, źródło danych, partie, historia transakcji |
| Dodaj / edytuj | `Pantry.AddItem` | Wybór produktu (lub utworzenie), ilość, jednostka, data ważności, miejsce |
| Katalog produktów | `Products.List` | Zarządzanie definicjami produktów niezależnie od stanu |
| Skaner | `Pantry.Scanner` | Skanowanie kodu kreskowego (MVP 3) |

## Dodawanie produktu — przepływ

```
1. Użytkownik wyszukuje nazwę
2. Trafienie w katalogu?
   TAK → wybiera produkt
   NIE → tworzy produkt (nazwa, kategoria, jednostka domyślna)
         → opcjonalnie pobiera dane odżywcze (OFF/USDA, MVP 3)
3. Podaje ilość + jednostkę (QuantityInput)
4. Opcjonalnie: data ważności, miejsce przechowywania, notatka
5. Zapis: InventoryItem + InventoryTransaction(type='ADD')
```

Dopuszczalne jednostki: `g`, `kg`, `mg`, `ml`, `l`, `szt.`, `opakowanie`.
Jednostka `opakowanie` wymaga wcześniejszego zdefiniowania rozmiaru opakowania
w produkcie — inaczej blokujemy zapis z podpowiedzią, czego brakuje.

## Zużycie i historia

Każda zmiana stanu tworzy `InventoryTransaction`. Transakcje są append-only.

Źródła zużycia:
- ręczne (użytkownik zmniejsza ilość),
- ugotowanie przepisu (tryb Gotowanie, MVP 4) — odejmuje składniki,
- oznaczenie posiłku jako zjedzony w kalendarzu (MVP 2),
- wyrzucenie po terminie (`DISCARD`, `reason.kind='expiry'`),
- głos (MVP 4).

Zużycie zdejmuje z partii wg **FEFO** (`04-domain-algorithms.md` §5).

Ekran historii pokazuje transakcje produktu chronologicznie z powodem.
Historia jest podstawą przyszłych statystyk zużycia — nie kasujemy jej.

## Daty ważności

- `expiryDate` jest opcjonalne.
- Pozycje z terminem ≤ 3 dni: oznaczenie `warning`; po terminie: `danger`.
- Sekcja „Kończy się termin" na górze listy, jeśli coś kwalifikuje.
- Bliskość terminu podbija ranking przepisu w „Poskładaj z lodówki"
  (`expiryUrgency` w §6 algorytmów).

## Skanowanie kodów kreskowych (MVP 3)

Trasy: `Pantry.Scanner`, `Pantry.BarcodeManual` (legacy), `Pantry.ScanResult`
(także w stacku Więcej — wejście z katalogu produktów).
Resolver: `src/services/food/foodSourceResolver.ts` / `lookupByBarcode.ts`.

```
1. Kamera (react-native-vision-camera 4.x, wbudowany code scanner / ML Kit)
   + pole EAN na tym samym ekranie (skan wypełnia pole; ręczne wpisanie też)
2. Odczyt kodu → katalog products.barcodes → foodCache → OFF → USDA (opcjonalnie)
   TRAFIENIE → Pantry.ScanResult → szybkie dodanie ilości (`Pantry.AddItem`)
   BRAK / ręczna edycja → `Products.Form` z automatycznie uzupełnionymi
   polami z draftu OFF (nazwa, marka, kategoria, opakowanie, makro/mikro,
   alergeny, skład, kod). Użytkownik może poprawić przed zapisem.
   Po **Zapisz** wracamy od razu do `Pantry.Scanner` (skanowanie seryjne),
   nie do `ScanResult` tego samego kodu.
3. Każdy nowy kod dopisujemy do product.barcodes (także „dopisz do istniejącego”)
4. Utworzenie produktu ze skanu jest **idempotentne** względem kodu:
   lokalny katalog → zapytanie Firestore → dopiero wtedy `create`.
   Po create `lastLookup` przechodzi na `source: 'catalog'`, żeby ponowne
   „Dodaj” nie tworzyło duplikatu. Double-tap blokuje `useRef` lock.
5. Skanowanie seryjne: „Skanuj kolejny” wraca do skanera bez wychodzenia ze stosu
6. Wejścia: Lodówka i Katalog produktów (szyna: aparat etykiety + skaner EAN)
7. Alternatywa „jedno zdjęcie”: FAB aparatu na `Pantry.List` → OCR etykiety (AI #5).
   Gdy na zdjęciu widać EAN, AI zwraca `barcodes`; po walidacji checksum → ten sam
   pipeline co skaner (`lookup` → `Pantry.ScanResult`), a pola OCR trafiają do
   formularza jako `pendingPatch`. Bez EAN → od razu `Products.Form`.
```

Wymagania UX skanera: ramka celownicza, informacja zwrotna (podwójna wibracja)
po odczycie, debounce ~1,8 s, obsługa braku uprawnień do kamery, pole kodu
zawsze widoczne (focus w polu wstrzymuje skanowanie kamery).

Formularz produktu (`Products.Form`) to kreator kroków: podstawy, opcjonalne
przeliczenia / wartości odżywcze / mikro (zielony check gdy sekcja ma dane,
szary gdy pusta — można pominąć i zapisać), dodatki. Listy produktów pokazują
ikonę kategorii (Lucide) na lewo od nazwy.

## Poskładaj z lodówki

Wejście z ekranu spiżarni. Algorytm: `04-domain-algorithms.md` §6.

- Domyślnie kubełek `READY`.
- Przycisk **„Mało brakuje do tych dań"** odsłania kubełek `ALMOST` (1–3 braki),
  z wyszczególnieniem, czego brakuje i w jakiej ilości.
- Przepisy wymagające sprzętu, którego nie ma, są oznaczone i spychane w dół.
- To jest algorytm wbudowany. AI tu nie występuje.

## Asystent głosowy (MVP 4)

Komendy: „Dodaj mleko 2 litry", „Usuń mleko 1 opakowanie", „Ile mam mąki".
Braki w wypowiedzi asystent uzupełnia pytaniami. Szczegóły:
`10-voice-assistant.md`.

## Reguły walidacji

- `amount > 0`; wartości ujemne odrzucamy.
- Zmiana jednostki na niekompatybilną wymaga danych konwersji — inaczej
  komunikat „uzupełnij gramaturę / gęstość produktu".
- Usunięcie produktu z katalogu, gdy istnieją pozycje spiżarni, przepisy,
  pozycje listy zakupów lub wpisy kalendarza go używające: **blokada** +
  propozycja archiwizacji (`isArchived`). Trwałe usunięcie jest dostępne
  w formularzu produktu dopiero bez takich powiązań (z potwierdzeniem).

## Stany brzegowe

- Ten sam produkt w `g` i w `szt.` bez `piece.grams` → stan pokazujemy rozbity
  na dwie jednostki, nie sumujemy na siłę.
- Produkt bez danych odżywczych → widoczny znacznik „brak danych" i skrót do
  uzupełnienia.
- Offline → dodawanie działa (Firestore cache), pobranie danych z OFF nie.
