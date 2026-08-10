# Przepisy (Recipes)

## Cel

Własna baza przepisów użytkownika. Przepisy są wejściem dla „Poskładaj z lodówki",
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
Kompresja przed uploadem (maks. 1600 px dłuższy bok, jakość 0.8) — robi ją
systemowy selektor obrazów (`react-native-image-picker`), zdjęcie można wybrać
z galerii albo zrobić aparatem. Aparat wymaga zgody `CAMERA` w czasie działania:
uprawnienie jest w manifeście (potrzebne też skanowaniu kodów w MVP 3), a wtedy
selektor odmawia startu, dopóki użytkownik nie wyrazi zgody. Odmowa nie blokuje
dodania zdjęcia z galerii.

W dokumencie przepisu trzymamy **ścieżki**, nie adresy URL: adres pobrania ma
token i nie da się go odtworzyć po reinstalacji. Adresy pobierane są raz na
sesję i trzymane w cache’u w pamięci — każde `getDownloadURL` to osobne
zapytanie do Storage.

Usunięcie zdjęcia najpierw aktualizuje dokument, a dopiero potem kasuje plik;
odwrotna kolejność zostawiałaby przepis wskazujący na nieistniejący obraz.
Skasowanie przepisu sprząta jego pliki, ale nie blokuje się na nich —
nieusunięty plik to tylko koszt miejsca.

Reguły Storage odrzucają pliki od 5 MB i nie-obrazy (`firebase/storage.rules`),
więc rozmiar sprawdzamy też przed wysyłką, żeby pokazać zrozumiały komunikat.
Kasowanie ma w regułach osobny warunek — przy `delete` nie ma `request.resource`,
więc warunek na rozmiar i typ nigdy by nie przeszedł.

## Reguły walidacji

- Nazwa wymagana i unikalna w obrębie użytkownika (po `nameNormalized`).
- `defaultServings >= 1`.
- Kroki numerowane ciągle od 1; przy usunięciu kroku przenumerowanie.
- Przepis bez składników jest dozwolony tylko dla `kind='base'` w trakcie edycji,
  ale nie może być zaplanowany w kalendarzu.
