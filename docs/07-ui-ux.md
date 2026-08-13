# 07 — Interfejs i doświadczenie użytkownika

Cel wg specyfikacji: nowoczesny, prosty, płynnie animowany, intuicyjny
i **uspokajający**. Czytelność w różnych rozdzielczościach.

## Zasady projektowe

1. **Jedna decyzja na ekran.** Ekran ma jedną główną akcję (FAB lub przycisk
   główny). Reszta jest drugorzędna.
2. **Spokojna paleta.** Stonowane zielenie i ciepłe neutralne; kolory
   akcentowe używane oszczędnie i wyłącznie znaczeniowo (brak, ostrzeżenie,
   sukces).
3. **Nic nie miga i nie skacze.** Animacje wejścia 180–240 ms, `ease-out`;
   przejścia list – `LinearTransition` z Reanimated. Brak animacji dłuższych
   niż 400 ms.
4. **Czytelność przed gęstością.** Minimalny rozmiar tekstu podstawowego 16 sp,
   kontrast ≥ 4.5:1, obszar dotyku ≥ 48 dp.
5. **Stan pusty zawsze coś podpowiada.** Każda lista ma ekran pusty
   z jednym zdaniem i akcją.

## Tokeny (`src/ui/theme/`)

```ts
spacing:      4, 8, 12, 16, 24, 32, 48          // skala 4 pt
radius:       sm 8, md 12, lg 16, pill 999
typography:   display 28/34, title 22/28, subtitle 18/24,
              body 16/22, caption 13/18         // rozmiar/interlinia
elevation:    0, 1, 2, 3                        // cienie + tint
duration:     fast 120, base 200, slow 320
easing:       standard (0.2, 0, 0, 1)
```

Kolory semantyczne (jasny i ciemny wariant obowiązkowo):

```
surface, surfaceVariant, background, outline
textPrimary, textSecondary, textDisabled
primary, onPrimary
success        → produkt dostępny, posiłek zbilansowany
warning        → mało brakuje, zbliża się termin ważności
danger         → brak produktów, przeterminowane
info           → dane niepełne / źródło zewnętrzne
```

**Znaczenie kolorów jest globalne.** Czerwona karta w kalendarzu = brak
produktów (`04-domain-algorithms.md` §7). Żółta = 1–3 braki. Zielona = gotowe.
Nigdy nie używamy tych kolorów dekoracyjnie.

## Prymitywy (`src/ui/components/`)

`Screen`, `AppBar`, `Card`, `ListItem`, `Button` (primary/secondary/ghost/danger,
opcjonalna ikona Lucide), `IconButton`, `TextField`, `SelectField` (otwiera Sheet),
`DateField` (kalendarz + format DD.MM.RRRR; wartość kanoniczna `IsoDate`),
`DateStepper` (dzień ±1 + tap otwiera kalendarz), `QuantityInput` (liczba + wybór
jednostki w `ChipRow`), `Chip`, `ChipRow` (poziomy scroll filtrów — nigdy `flexWrap`
dla długich list; po wyborze chipa scroll wyśrodkowuje go, z sąsiadami po
bokach — działa automatycznie dla `selected`, opcjonalne `centerIndex`),
`OptionPickerSheet` (generyczny wybór z listy), `Sheet`,
`SideActionRail` (szyna FAB-ów przy lewej/prawej krawędzi nad tab barem;
strona z `UserSettings.controlsSide`), `CenteredActions` (wyśrodkowanie rzędów CTA
między left/right bar),
`ConfirmDialog`, `EmptyState`, `Skeleton`, `Toast`, `NutritionBar` (pasek udziału makro).

Układ pod tabami: `[leftBar][content][rightBar]`. **Przyciski** (`Button` fullWidth
oraz grupy w `CenteredActions`) są wycentrowane w środkowej kolumnie i nie
zachodzą na szyny. Listy, tekst i inne elementy mogą zachodzić na strefę szyn.
`Toast` używa gutteru + `overlayBottom` (nad tab barem i szyną). Stopka skanera
siedzi w flow layoutu nad tab barem — bez `overlayBottom`, żeby nie zostawiać
pustego pasa pod polem kodu.
Akcje list (Lodówka: skan/dodaj, Katalog produktów: skan/dodaj, Przepisy: dodaj,
Zakupy: nowa lista, Szczegół listy zakupów: dodaj pozycję) rejestrują się w
`SideActionRail` przez `useRegisterSideRailActions` — nie w `AppBar`.
Czyszczenie przy blur jest po `ownerId`, żeby wyścig focusu w stacku nie
kasował FAB-ów kolejnego ekranu. AppBar bez trailing Plus/Scan na tych listach.

Błędy walidacji formularzy pokazujemy bezpośrednio pod polem (`errorText`),
nie zbiorczo na końcu ekranu. Błędy zapisu / akcji globalnej mogą zostać przy przycisku.

Długie wybory i wybór z listy etykiet (kategoria produktu, sprzęt, przepis,
rodzaj posiłku w planie dnia) → `SelectField` + Sheet.
Krótkie filtry (2–8 opcji) → `ChipRow`. Nie budujemy „ścian” chipów z `flexWrap`.

## Wzorce ekranów

| Wzorzec | Zastosowanie |
|---|---|
| Lista + wyszukiwarka + filtry w nagłówku | Spiżarnia, Przepisy, Produkty |
| Bottom sheet do szybkiego dodania | Dodanie produktu, dodanie pozycji do listy |
| Ekran szczegółu z sekcjami | Produkt, Przepis |
| Kreator wielokrokowy | Nowy przepis (podstawy → składniki → kroki → sprzęt) |
| Tryb pełnoekranowy | Gotowanie, Skaner, Zakupy |

## Dostępność

- Wszystkie ikony mają `accessibilityLabel` z i18n.
- Skalowanie czcionki systemowej respektowane do 130%; layouty nie mogą się
  łamać (testujemy przy 130%).
- Tryb ciemny jest **domyślny** (`ThemeProvider` + `MODE_NIGHT_YES` na Androidzie).
  Paleta jasna zostaje w kodzie pod przyszłe przełączanie w ustawieniach.
- Tryb gotowania i tryb zakupów: duża typografia, wysoki kontrast, blokada
  wygaszania ekranu.

## Animacje — konkretne miejsca

- Dodanie produktu do spiżarni: pozycja wjeżdża z fade + slide 8 dp.
- Odznaczenie pozycji w trybie zakupów: przekreślenie + wygaszenie do 40%.
- Przejście między krokami gotowania: poziomy slide z gestem swipe.
- Zmiana liczby porcji: liczby animowane (`withTiming`), bez przeładowania listy.
- Wszystkie animacje respektują `AccessibilityInfo.isReduceMotionEnabled`.

## Ikonografia i grafika

- Logo / ikona launchera: `assets/branding/app-icon.png` (źródło 1024²);
  warianty Android w `android/app/src/main/res/mipmap-*` (`ic_launcher`,
  `ic_launcher_round`). Regeneracja: `python tools/generate-app-icon.py`
  (wymaga Pillow; źródło ścieżki w skrypcie).
- Jeden zestaw ikon UI (Phosphor lub Lucide), waga „regular", rozmiar 24 dp.
- Zdjęcia przepisów: proporcja 4:3, `resizeMode="cover"`, placeholder
  z pierwszą literą nazwy na tle koloru pochodnego od hasha nazwy.
