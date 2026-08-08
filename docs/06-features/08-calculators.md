# Kalkulatory

Kalkulatory pełnią dwie role: są **wspólnym silnikiem obliczeń** dla całej
aplikacji oraz **osobnym ekranem**, na którym użytkownik może coś przeliczyć
samodzielnie.

## Silnik

Cała matematyka mieszka w `src/domain/nutrition/` i jest opisana w
`04-domain-algorithms.md`:

| Funkcja | Zastosowanie w aplikacji |
|---|---|
| `productNutrition` | spiżarnia, przepisy, posiłki, lista zakupów |
| `recipeNutrition` / `servingNutrition` | przepisy, kalendarz, gotowanie |
| `mealNutrition` / `dayNutrition` | kalendarz |
| `macroBalance` | kalendarz, przepisy, ustawienia (podgląd reguł) |
| `convert` / `toCanonical` | wszędzie, gdzie występują ilości |
| `bmi`, `bmr`, `tdee` | ekran kalkulatorów |

Funkcje są czyste, bez I/O i bez React — dzięki temu ten sam kod liczy
w każdym miejscu aplikacji i jest w pełni testowalny.

## Ekran kalkulatorów

Trasa `Calculators.Home`, zakładki:

### 1. Produkt

Wybór produktu + ilość + jednostka → kcal, białko, tłuszcz, węglowodany
(oraz pozostałe pola, jeśli są). Pokazujemy źródło danych i podstawę
(`per 100 g` / `per 100 ml`).

### 2. Przepis

Wybór przepisu + liczba porcji → wartości na całość i na porcję, pasek
zbilansowania wg reguł użytkownika, informacja o pokryciu danych.
Możliwość włączenia składników opcjonalnych.

### 3. Posiłek złożony

Dowolna lista pozycji (produkty i/lub przepisy z porcjami) → suma i ocena
bilansu. Przydatne do sprawdzenia pomysłu przed wpisaniem go do kalendarza.
Możliwość zapisania zestawu jako posiłku w kalendarzu.

### 4. Jednostki

Przelicznik między jednostkami dla wybranego produktu (g ⇄ ml ⇄ szt. ⇄ opak.),
wykorzystujący `density`, `piece.grams` i `package`. Gdy brakuje danych,
kalkulator mówi wprost, czego brakuje, i pozwala to uzupełnić.

### 5. Zapotrzebowanie

BMI, BMR (Mifflin-St Jeor), TDEE z profilu użytkownika, z możliwością
nadpisania parametrów bez zmieniania profilu.

Komunikat obowiązkowy: wyniki są orientacyjne i nie stanowią porady
medycznej ani dietetycznej.

## Prezentacja liczb

- kcal: bez miejsc dziesiętnych.
- Makro: jedno miejsce dziesiętne, separator przecinek (`pl-PL`).
- Nie zaokrąglamy w trakcie obliczeń — wyłącznie przy wyświetleniu.
- Gdy `nutrition.kcal` różni się od sumy Atwatera o > 10%, pokazujemy znacznik
  „dane produktu wymagają weryfikacji" (`04-domain-algorithms.md` §4).
- Przy `coverage < 1` wynik jest opatrzony informacją „dane dla X z Y składników".

## Czego kalkulatory nie robią

- Nie proponują diety ani celów.
- Nie korzystają z AI w żadnym zakresie.
- Nie zapisują nic poza jawną akcją użytkownika („zapisz jako posiłek").
