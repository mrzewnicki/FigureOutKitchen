# 04 — Algorytmy domenowe

Wszystko poniżej jest deterministyczne, czyste i mieszka w `src/domain/`.
**AI nie uczestniczy w żadnym z tych obliczeń.** Każdy algorytm ma testy
jednostkowe z przypadkami brzegowymi wypisanymi na końcu sekcji.

---

## 1. Konwersja jednostek

Jednostki bazowe: masa → `g`, objętość → `ml`, sztuki → `piece`.

```
UNIT_KIND:  mg,g,kg → mass | ml,l → volume | piece → count | package → package
TO_BASE:    mg = 0.001 g | g = 1 g | kg = 1000 g | ml = 1 ml | l = 1000 ml
```

```
toCanonical(quantity, product) -> CanonicalQuantity | ConversionError

1. kind = UNIT_KIND[quantity.unit]
2. jeśli kind = mass    → { amount: quantity.amount * TO_BASE[unit], unit: 'g' }
3. jeśli kind = volume  → { amount: quantity.amount * TO_BASE[unit], unit: 'ml' }
4. jeśli kind = count   → { amount: quantity.amount, unit: 'piece' }
5. jeśli kind = package →
       jeśli brak product.measurement.package → ConversionError('missing_package_size')
       przelicz rekurencyjnie: toCanonical({amount: q.amount * pkg.amount, unit: pkg.unit}, product)
```

Konwersja **między rodzajami** (potrzebna np. gdy przepis żąda `ml`, a stan jest
w `g`):

```
convert(from: CanonicalQuantity, toUnit, product)

mass ⇄ volume   wymaga product.measurement.density (g/ml):
                  g  = ml * density
                  ml = g / density
count → mass    wymaga product.measurement.piece.grams
mass → count    wymaga piece.grams; wynik ułamkowy dozwolony w obliczeniach,
                  ale zaokrąglany w górę przy zakupach
count ⇄ volume  przez masę (piece.grams → density)
```

Gdy brakuje danych do konwersji, funkcja **nie zgaduje**. Zwraca
`ConversionError`, a warstwa wyżej:
- w kalkulacjach odżywczych — pomija składnik i obniża `coverage`,
- w dopasowaniu przepisów — traktuje składnik jako „nieustalony” (osobny kubełek),
- w UI — pokazuje podpowiedź „uzupełnij gramaturę produktu”.

**Przypadki testowe:** kg→g, l→ml, opakowanie bez definicji, gęstość brak,
ilość ujemna (błąd walidacji), 0 (dozwolone), bardzo duże liczby.

---

## 2. Wartości odżywcze produktu

Podstawa: `Product.nutrition` w przeliczeniu na 100 g lub 100 ml
(`nutritionBasis`).

```
productNutrition(product, quantity) -> NutritionFacts | undefined

1. jeśli brak product.nutrition → undefined
2. base   = product.nutritionBasis = 'per_100g' ? 'g' : 'ml'
3. amount = convert(toCanonical(quantity, product), base, product)
4. factor = amount / 100
5. dla każdego zdefiniowanego pola f: result[f] = product.nutrition[f] * factor
```

Wzór referencyjny ze specyfikacji: `value = valuePer100g × consumedAmount / 100`.

Zaokrąglanie: **nie zaokrąglamy w obliczeniach**, tylko przy prezentacji
(kcal → 0 miejsc, makro → 1 miejsce).

---

## 3. Wartości odżywcze przepisu i porcji

```
recipeNutrition(recipe, servings, ctx) -> RecipeNutritionResult

1. expanded = expandRecipe(recipe)          // wraz z przepisami bazowymi
2. scale   = servings / recipe.defaultServings
3. total = ZERO
   known = 0; all = 0
   dla każdego składnika i w expanded.ingredients:
       all += 1
       n = productNutrition(product(i.productId), scale(i.quantity, scale))
       jeśli n zdefiniowane → total += n; known += 1
       w przeciwnym razie   → zapisz i na liście missingData
4. perServing = total / servings
5. coverage = known / all
6. zwróć { perRecipe: total, perServing, coverage, missingData }
```

- Składniki `optional: true` są **wyłączone domyślnie**; użytkownik może je
  włączyć w kalkulatorze — wtedy wchodzą do sumy.
- `coverage < 1` musi być widoczne w UI (np. „dane dla 8 z 10 składników”).
  Nigdy nie pokazujemy niepełnej sumy jako pewnej.
- `servingNutrition = recipeNutrition / numberOfServings` — zgodnie ze specyfikacją.

```
mealNutrition(plannedMeal) = Σ entries:
    type='recipe'  → recipeNutrition(recipe, entry.servings).perServing * entry.servings
    type='product' → productNutrition(product, entry.quantity)

dayNutrition(date) = Σ mealNutrition(posiłki tego dnia)
```

---

## 4. Bilans posiłku wg reguł użytkownika

Współczynniki Atwatera: białko 4 kcal/g, węglowodany 4 kcal/g, tłuszcz 9 kcal/g.

```
macroBalance(nutrition, rules) -> BalanceResult

1. kcalP = protein * 4 ; kcalC = carbs * 4 ; kcalF = fat * 9
2. kcalSum = kcalP + kcalC + kcalF
3. jeśli kcalSum = 0 → { status: 'unknown' }
4. pct = { protein: kcalP/kcalSum, carbs: kcalC/kcalSum, fat: kcalF/kcalSum } * 100
5. dla każdego makro: inRange = pct[m] >= rules[m].minPct && pct[m] <= rules[m].maxPct
6. status = wszystkie inRange ? 'balanced'
          : każde odchylenie <= 5 p.p. ? 'near'
          : 'unbalanced'
7. zwróć { pct, perMacro: {inRange, deltaPp}, status, kcalFromMacros: kcalSum }
```

Uwaga o niespójności danych: `nutrition.kcal` z etykiety bywa różne od
`kcalSum` (błony pokarmowe, poliole, zaokrąglenia producenta). Zasada:
- **procenty liczymy zawsze względem `kcalSum`** (żeby sumowały się do 100%),
- **kalorie pokazujemy z `nutrition.kcal`**, jeśli jest; w przeciwnym razie `kcalSum`,
- jeśli różnica > 10%, oznaczamy dane produktu jako podejrzane w UI.

---

## 5. Stan spiżarni

```
stockByProduct(items) -> Map<productId, { canonical, batches, nearestExpiry }>

grupuj items po productId
sumuj canonical.amount (wszystkie partie tego samego produktu mają tę samą
    jednostkę bazową; jeśli nie — konwertuj przez product.measurement)
nearestExpiry = min(expiryDate) spośród partii
```

**Kolejność zużycia: FEFO** (first expired, first out). Przy zużyciu
zdejmujemy najpierw z partii o najbliższej dacie ważności, a gdy dat brak —
z najstarszej (`addedAt`).

```
consume(productId, quantity, reason) -> InventoryTransaction[]

1. need = toCanonical(quantity, product)
2. batches = partie posortowane FEFO
3. dopóki need > 0 i są partie:
       take = min(need, batch.canonical.amount)
       zmniejsz partię, utwórz transakcję CONSUME(-take, batch)
       jeśli partia = 0 → usuń partię
       need -= take
4. jeśli need > 0 po wyczerpaniu partii:
       utwórz transakcję CONSUME z ujemnym saldem i oznacz `shortfall`
       (dopuszczamy stan ujemny tylko w raportowaniu, nie w spiżarni)
```

---

## 6. Dopasowanie przepisów („Poskładaj z lodówki")

Wejście: stan spiżarni, przepisy, sprzęt, opcjonalne filtry (tagi, czas).
Wyjście: trzy kubełki.

```
matchRecipes(recipes, stock, equipment, opts) -> MatchResult[]

dla każdego recipe:
  expanded = expandRecipe(recipe)
  required = składniki wymagane (optional=false), przeskalowane do
             opts.servings ?? recipe.defaultServings

  missing = []
  unknown = []
  dla każdego składnika:
      jeśli brak productId → unknown.push(...)        // składnik tekstowy
      need = toCanonical(...)  (błąd konwersji → unknown)
      have = stock[productId]?.canonical.amount ?? 0
      jeśli have + EPS < need → missing.push({ productId, shortage: need - have })

  equipmentMissing = recipe.equipmentIds ∖ dostępny sprzęt (isAvailable)

  bucket =
      missing.length = 0 && equipmentMissing.length = 0 → 'READY'
      missing.length ∈ 1..3                             → 'ALMOST'
      w przeciwnym razie                                → 'NOT_AVAILABLE'
```

Sortowanie w obrębie kubełka (score malejąco):

```
score = 100 * coverage                      // udział pokrytych składników
      + 15 * (isFavorite ? 1 : 0)
      + 20 * expiryUrgency                  // 0..1: użycie produktów bliskich terminu
      - 5  * missing.length
      - 10 * (equipmentMissing.length > 0 ? 1 : 0)
      - 3  * unknown.length

expiryUrgency = max po składnikach: clamp(1 - dniDoTerminu/7, 0, 1)
```

Zasady UI: kubełek `READY` widoczny domyślnie, `ALMOST` dopiero po kliknięciu
„Mało brakuje do tych dań", `NOT_AVAILABLE` tylko w wyszukiwaniu pełnym.

**To jest algorytm wbudowany, nie AI.** AI (`recipe_suggestion`) proponuje
wyłącznie *nowe* przepisy, których użytkownik nie ma w bazie.

---

## 7. Prognoza zużycia w czasie

Rozwiązuje przykład ze specyfikacji: 2 bułki w spiżarni, po 2 bułki
w poniedziałek i wtorek ⇒ poniedziałek pokryty, wtorek zgłasza brak 2 bułek.

```
forecast(range: {from, to}, stock, plannedMeals, recipes, products) -> ForecastResult

1. balance = kopia stanu bieżącego: Map<productId, number(canonical)>
2. events = plannedMeals w zakresie, posortowane po (date asc, slotIndex asc)
3. shortages = Map<productId, { total, firstShortDate, perMeal[] }>
4. dla każdego event e:
       requirements = rozwiń wpisy e na listę (productId, canonicalAmount)
       mealStatus = 'covered'
       dla każdego (p, need):
           have = balance[p] ?? 0
           used = min(have, need)
           balance[p] = have - used
           short = need - used
           jeśli short > 0:
               shortages[p].total += short
               shortages[p].firstShortDate = min(dotychczasowa, e.date)
               shortages[p].perMeal.push({ mealId: e.id, short })
               mealStatus = 'missing'
       zapisz status dla e
5. zwróć { perMeal: Map<mealId, 'covered'|'missing'|'unknown'>, shortages, balanceTimeline }
```

Właściwości, których pilnujemy w testach:
- kolejność chronologiczna decyduje o tym, który posiłek dostaje produkt,
- posiłek już `cooked` **nie** konsumuje zapasu ponownie (zużycie zostało już
  zapisane jako transakcja),
- `balanceTimeline` pozwala pokazać wykres „ile zostanie danego dnia”,
- składniki bez `productId` lub bez możliwości konwersji → `unknown`,
  nie fałszują wyniku.

Karta przepisu w kalendarzu jest **czerwona** wtedy i tylko wtedy, gdy
`perMeal[mealId] = 'missing'`.

---

## 8. Rezerwa „Zawsze gotowy"

```
alwaysReadyRequirements(recipes, stock) -> Requirement[]

dla każdego recipe z isAlwaysReady = true:
    required = składniki przeskalowane do 1 porcji
    dla każdego: short = max(0, need - dostępne po odjęciu rezerw planu)
    jeśli short > 0 → dopisz do listy braków ze źródłem 'always_ready'
```

Sprawdzenie uruchamiamy przy generowaniu listy zakupów oraz na żądanie
z ekranu przepisów. Rezerwa jest liczona **po** prognozie z punktu 7,
żeby plan miał pierwszeństwo.

---

## 9. Generowanie listy zakupów

```
generateShoppingList(range, forecastResult, alwaysReady, settings) -> ShoppingList

1. items = agreguj shortages z forecast + alwaysReady po productId
2. dla każdego item:
       źródła = lista posiłków/przepisów, które wygenerowały brak (do grupowania „po daniach”)
       jednostka zakupowa = product.defaultUnit (albo 'package', jeśli zdefiniowane opakowanie)
       amount = roundUpToPurchasable(shortage, product)
       category = product.category
3. grouping = settings.shoppingGrouping ('by_category' | 'by_meal')
4. pozycje bez productId (składniki tekstowe) trafiają na listę jako freeText
```

```
roundUpToPurchasable(canonicalAmount, product)

jeśli product.measurement.package → ceil(amount / packageCanonical) opakowań
w przeciwnym razie jeśli jednostka bazowa 'piece' → ceil(amount)
w przeciwnym razie → zaokrąglij w górę do 10 g / 10 ml
```

Zasada: **nigdy nie zaokrąglamy w dół** — lepiej kupić więcej niż zabraknąć.

---

## 10. Kalkulatory pomocnicze (osobny ekran)

Wszystkie korzystają z funkcji 1–4. Dodatkowo:

```
BMI      = weightKg / (heightCm/100)^2
BMR (Mifflin-St Jeor):
    mężczyzna: 10*kg + 6.25*cm - 5*wiek + 5
    kobieta:   10*kg + 6.25*cm - 5*wiek - 161
TDEE = BMR * activityFactor
    sedentary 1.2 | light 1.375 | moderate 1.55 | active 1.725 | very_active 1.9
```

BMR/TDEE są **sugestią**, nie zaleceniem medycznym — UI musi to komunikować
i nie może ich prezentować jako celu, dopóki użytkownik go nie zatwierdzi.

---

## 11. Normalizacja tekstu (wyszukiwanie i głos)

```
normalize(text) = text
    .toLowerCase()
    .normalize('NFD').replace(diakrytyki, '')   // ą→a, ł→l wymaga własnej mapy
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim().replace(/\s+/g, ' ')
```

Uwaga: `ł` nie rozkłada się przez NFD — potrzebna jawna mapa
`ą→a ć→c ę→e ł→l ń→n ó→o ś→s ź→z ż→z`.

Dopasowanie nazwy produktu: dokładne → prefiks → zawieranie →
odległość Levenshteina ≤ 2 dla słów ≥ 5 znaków. Progi są stałymi w
`src/domain/search/constants.ts`.
