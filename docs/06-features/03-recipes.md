# Przepisy (Recipes)

## Cel

Własna baza przepisów użytkownika. Przepisy są wejściem dla „Znajdź przepis",
kalendarza, listy zakupów i trybu gotowania.

## Model

`Recipe`, `RecipeIngredient`, `RecipeStep`, `RecipeNote` —
`docs/03-data-model.md`.

Przepis przechowuje: nazwę, tagi/kategorie, opis, zdjęcia, wymagane produkty,
wymagany sprzęt, kroki, porady/ostrzeżenia, orientacyjny czas przygotowania,
domyślną liczbę porcji oraz oznaczenia `Ulubiony` i `Zawsze gotowy`.

Krok przechowuje: numer, opis, porady/sugestie/ostrzeżenia (opcjonalnie czas
i sprzęt).

## Rodzaje przepisów i kompozycja

```
kind = 'complete'  — pełne danie od początku do końca
kind = 'base'      — baza wielokrotnego użytku (np. ciasto, sos, zasmażka)
kind = 'addon'     — dodatek rozbudowujący bazę
```

Przepis może wskazywać `baseRecipeIds`. Z bazy + dodatku powstaje jedno danie.

```
expandRecipe(recipe) ->
    ingredients = Σ składniki przepisów bazowych (rekurencyjnie) + własne
    equipment   = ∪ sprzęt bazowych + własny
    steps       = kroki bazowych (w kolejności referencji) + własne,
                  przenumerowane 1..n, z etykietą pochodzenia
```

Zasady:
- Cykle zabronione — walidacja przy zapisie (`detectCycle`).
- Głębokość zagnieżdżenia maksymalnie 3.
- Skalowanie porcji dotyczy również przepisów bazowych.
- Widok przepisu pokazuje, które kroki pochodzą z bazy (rozwijana sekcja).

## Porcje

- `defaultServings` — na ile porcji jest przepis w postaci zapisanej.
- Użytkownik przy planowaniu i gotowaniu podaje własną liczbę porcji;
  składniki i wartości odżywcze skalują się liniowo (`scale = servings / defaultServings`).
- Nadmiarowe porcje można przenieść na inny dzień/posiłek — powstaje wpis
  `PlannedMealEntry` z `fromLeftoverOfMealId`, który **nie** generuje ponownego
  zapotrzebowania na produkty (`05-calendar.md`).

## Oznaczenia

| Oznaczenie | Pole | Skutek |
|---|---|---|
| Ulubiony | `isFavorite` | Wyżej w rankingu (+15), własny filtr na liście |
| Zawsze gotowy | `isAlwaysReady` | Lista zakupów pilnuje składników na 1 porcję (`04-domain-algorithms.md` §8) |

## Ekrany

| Ekran | Trasa | Zawartość |
|---|---|---|
| Lista | `Recipes.List` | Wyszukiwarka, filtry (tagi, czas, ulubione, wykonalne teraz), sortowanie |
| Szczegół | `Recipes.Detail` | Zdjęcia, tagi, czas, porcje, składniki ze stanem posiadania, sprzęt, kroki, wartości odżywcze na porcję, przycisk „Gotuj" |
| Kreator | `Recipes.Edit` | 4 kroki: podstawy → składniki → kroki → sprzęt i notatki |

Kreator zapisuje szkic lokalnie po każdym kroku, żeby nie stracić pracy.

## Składniki

- Preferowane powiązanie z `Product` (`productId`) — bez niego przepis nie
  uczestniczy w prognozie i liście zakupów.
- Dozwolony składnik tekstowy (`freeText`) z możliwością późniejszego
  powiązania; UI wyraźnie zaznacza, że taki składnik jest pomijany w obliczeniach.
- `optional: true` — składnik nie wchodzi domyślnie do obliczeń ani do braków.

## Wartości odżywcze przepisu

Liczone przez `04-domain-algorithms.md` §3, cache w `nutritionCache`
z `inputsHash`. Prezentujemy zawsze **na porcję**, z możliwością przełączenia
na całość, oraz z informacją o pokryciu danych (`coverage`), jeśli < 100%.

Ocena zbilansowania wg reguł użytkownika (`§4`) pokazywana jako `NutritionBar`
z trzema zakresami.

## Zdjęcia

Firebase Storage, ścieżka `users/{uid}/recipes/{recipeId}/{photoId}.jpg`.
Kompresja przed uploadem (maks. 1600 px dłuższy bok, jakość 0.8). Miniatury
generowane lokalnie i cache’owane.

## Reguły walidacji

- Nazwa wymagana i unikalna w obrębie użytkownika (po `nameNormalized`).
- `defaultServings >= 1`.
- Kroki numerowane ciągle od 1; przy usunięciu kroku przenumerowanie.
- Przepis bez składników jest dozwolony tylko dla `kind='base'` w trakcie edycji,
  ale nie może być zaplanowany w kalendarzu.
