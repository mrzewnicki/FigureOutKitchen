# 03 — Model danych

Wszystkie definicje to źródło prawdy dla `src/domain/types/`. Zmiana modelu =
zmiana tego dokumentu w tym samym commicie.

## Zasady

1. **`Product` ≠ `InventoryItem`.** Produkt to definicja w katalogu (bez ilości),
   pozycja spiżarni to konkretna posiadana ilość. Rozdzielenie jest konieczne,
   bo ten sam produkt może występować w wielu partiach z różnymi datami ważności.
2. **Jednostki kanoniczne.** Każda ilość zapisywana jest tak, jak wprowadził ją
   użytkownik (`amount` + `unit`), a obliczenia działają na wartości kanonicznej
   (`g`, `ml`, `piece`). Konwersja: `04-domain-algorithms.md`.
3. **Wszystkie pola opcjonalne poza identyfikującymi.** Dane z baz zewnętrznych
   bywają niekompletne; brak wartości to `undefined`, nigdy `0`.
4. **`schemaVersion` w każdym dokumencie.** Umożliwia migracje bez zgadywania.
5. **Znaczniki czasu** jako `Timestamp` Firestore, w modelu domenowym jako `Date`.

## Typy podstawowe

```ts
type Id = string;
type IsoDate = string;        // 'YYYY-MM-DD' — dzień lokalny użytkownika
type Unit = 'mg' | 'g' | 'kg' | 'ml' | 'l' | 'piece' | 'package';
type UnitKind = 'mass' | 'volume' | 'count' | 'package';

interface Quantity {
  amount: number;
  unit: Unit;
}

/** Ilość sprowadzona do jednostki bazowej: 'g' | 'ml' | 'piece'. */
interface CanonicalQuantity {
  amount: number;
  unit: 'g' | 'ml' | 'piece';
}

interface NutritionFacts {
  kcal?: number;
  protein?: number;        // g
  fat?: number;            // g
  saturatedFat?: number;   // g
  carbs?: number;          // g (przyswajalne, zgodnie z etykietą UE)
  sugars?: number;         // g
  fiber?: number;          // g
  salt?: number;           // g
  sodium?: number;         // mg
  micro?: Record<string, number>; // rozszerzalne: witaminy, minerały
}

type DataProvider = 'user' | 'off' | 'usda' | 'pzh' | 'efsa' | 'ai_assisted';

interface DataSourceRef {
  provider: DataProvider;
  externalId?: string;
  fetchedAt?: Date;
  license?: string;
  confidence?: 'high' | 'medium' | 'low';
}
```

## Product — katalog produktów

```ts
type ProductCategory =
  | 'dairy' | 'bakery' | 'vegetables' | 'fruits' | 'meat' | 'fish' | 'eggs'
  | 'grains_pasta' | 'legumes' | 'nuts_seeds' | 'fats_oils' | 'spices_herbs'
  | 'sauces_condiments' | 'sweets_snacks' | 'beverages' | 'frozen'
  | 'canned_preserves' | 'ready_meals' | 'baking' | 'other';

interface Product {
  id: Id;
  name: string;                 // nazwa wyświetlana (PL), np. „Śmietana 18%”
  nameNormalized: string;       // lowercase, bez diakrytyków — do wyszukiwania
  aliases: string[];            // synonimy dla wyszukiwania i asystenta głosowego
  brand?: string;
  category: ProductCategory;
  defaultUnit: Unit;

  /** Dane potrzebne do konwersji między jednostkami. */
  measurement: {
    density?: number;                          // g/ml
    piece?: { grams: number; label?: string }; // 1 szt. = X g (np. bułka = 60 g)
    package?: { amount: number; unit: Unit };  // 1 opakowanie = X jednostki
  };

  nutrition?: NutritionFacts;
  nutritionBasis: 'per_100g' | 'per_100ml';

  barcodes: string[];
  source: DataSourceRef;
  tags: string[];               // dowolne etykiety użytkownika
  allergens: string[];          // np. z OFF allergens_tags (bez prefiksu en:/pl:)
  ingredientsText?: string;     // skład (preferowany PL)
  notes?: string;
  isArchived: boolean;

  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}
```

## InventoryItem — partia w spiżarni

```ts
type StorageLocation = 'fridge' | 'freezer' | 'pantry' | 'other';

interface InventoryItem {
  id: Id;
  productId: Id;
  quantity: Quantity;           // tak, jak wpisał użytkownik
  canonical: CanonicalQuantity; // wyliczone przy zapisie, do agregacji
  storage?: StorageLocation;
  expiryDate?: IsoDate;
  openedAt?: Date;
  note?: string;
  addedAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}
```

Stan produktu (`Stock`) nie jest osobnym dokumentem — to suma `canonical`
wszystkich niearchiwalnych partii danego `productId`, liczona w `domain`.

## InventoryTransaction — historia

```ts
type TransactionType =
  | 'ADD'        // dodanie do spiżarni
  | 'PURCHASE'   // dodanie w wyniku zakupów
  | 'CONSUME'    // zużycie (gotowanie, posiłek, ręcznie)
  | 'DISCARD'    // wyrzucenie (np. przeterminowane)
  | 'ADJUST';    // korekta inwentaryzacyjna

interface InventoryTransaction {
  id: Id;
  productId: Id;
  inventoryItemId?: Id;
  type: TransactionType;
  quantity: Quantity;
  canonical: CanonicalQuantity;   // dodatnia dla ADD/PURCHASE, ujemna dla CONSUME/DISCARD
  reason?: {
    kind: 'manual' | 'voice' | 'recipe' | 'meal' | 'shopping' | 'expiry';
    refId?: Id;
  };
  occurredAt: Date;
  createdAt: Date;
  schemaVersion: number;
}
```

Transakcje są **append-only**. Korekty zapisujemy jako `ADJUST`, nie edytujemy
historii.

## Equipment — sprzęt kuchenny

```ts
type EquipmentCategory =
  | 'heat' | 'cooling' | 'mixing' | 'cutting' | 'baking' | 'measuring' | 'other';

interface Equipment {
  id: Id;
  name: string;                // „Blender”, „Kuchenka indukcyjna”
  nameNormalized: string;
  category: EquipmentCategory;
  note?: string;
  isAvailable: boolean;        // sprzęt można czasowo wyłączyć (awaria)
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}
```

## Recipe — przepis

```ts
type RecipeKind = 'complete' | 'base' | 'addon';
type NoteKind = 'tip' | 'suggestion' | 'warning';

interface RecipeNote {
  kind: NoteKind;
  text: string;
}

interface RecipeIngredient {
  id: Id;
  productId?: Id;         // brak = składnik tekstowy, jeszcze nie w katalogu
  freeText?: string;
  quantity: Quantity;
  optional: boolean;
  note?: string;
}

interface RecipeStep {
  id: Id;
  order: number;          // 1..n, ciągłe
  description: string;
  notes: RecipeNote[];
  durationMinutes?: number;
  equipmentIds: Id[];     // sprzęt używany w tym kroku
}

interface Recipe {
  id: Id;
  name: string;
  nameNormalized: string;
  kind: RecipeKind;
  tags: string[];             // 'keto' | 'vege' | 'baza' | dowolne
  description?: string;
  photos: string[];           // ścieżki w Firebase Storage
  baseRecipeIds: Id[];        // referencje do przepisów bazowych (kind='base')

  ingredients: RecipeIngredient[];
  equipmentIds: Id[];         // wymagany sprzęt na poziomie przepisu
  steps: RecipeStep[];
  notes: RecipeNote[];

  prepTimeMinutes?: number;
  defaultServings: number;    // >= 1

  isFavorite: boolean;
  isAlwaysReady: boolean;

  nutritionCache?: {
    perRecipe: NutritionFacts;
    perServing: NutritionFacts;
    coverage: number;         // 0..1 — udział składników z pełnymi danymi
    inputsHash: string;
    computedAt: Date;
  };

  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}
```

Kompozycja przepisów: przepis `complete` lub `addon` może wskazywać
`baseRecipeIds`. Rozwinięcie (`expandRecipe`) sumuje składniki, sprzęt i kroki
przepisów bazowych przed składnikami i krokami przepisu głównego. Cykle są
zabronione — walidujemy przy zapisie.

## Plan posiłków

```ts
interface MealSlotDefinition {
  index: number;        // 0..n-1
  nameKey: string;      // klucz i18n, np. 'meals.slot.breakfast'
  customName?: string;
  timeOfDay?: string;   // opcjonalna godzina spożycia 'HH:mm' (czas lokalny)
}

interface PlannedMealEntry {
  id: Id;
  type: 'recipe' | 'product';
  refId: Id;                // recipeId lub productId
  servings?: number;        // dla type='recipe'
  quantity?: Quantity;      // dla type='product'
  fromLeftoverOfMealId?: Id; // porcja przeniesiona z innego posiłku
}

interface PlannedMeal {
  id: Id;
  date: IsoDate;
  slotIndex: number;
  entries: PlannedMealEntry[];
  status: 'planned' | 'cooked' | 'skipped';
  note?: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}
```

## Lista zakupów

```ts
type ShoppingListStatus = 'draft' | 'shopping' | 'done';
type ShoppingGrouping = 'by_category' | 'by_meal';

interface ShoppingListItem {
  id: Id;
  productId?: Id;
  freeText?: string;
  quantity: Quantity;
  canonical: CanonicalQuantity;
  category: ProductCategory;
  sources: Array<{
    kind: 'meal' | 'always_ready' | 'manual' | 'voice';
    refId?: Id;
    label?: string;            // np. nazwa dania, do grupowania „po daniach”
    quantity: Quantity;
  }>;
  isChecked: boolean;
  substitution?: {
    suggestedName: string;
    acceptedProductId?: Id;
    aiRequestId?: Id;
  };
}

interface ShoppingList {
  id: Id;
  name: string;
  status: ShoppingListStatus;
  range?: { from: IsoDate; to: IsoDate };
  grouping: ShoppingGrouping;
  items: ShoppingListItem[];
  generatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}
```

## Ustawienia użytkownika

```ts
type Sex = 'male' | 'female';
type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

interface MacroRange { minPct: number; maxPct: number }  // udział w kcal

interface BalanceRules {
  protein: MacroRange;   // domyślnie 20–30
  carbs: MacroRange;     // domyślnie 40–50
  fat: MacroRange;       // domyślnie 20–30
  dailyKcalTarget?: number;
  perMealKcalTolerancePct?: number;
}

interface UserSettings {
  uid: Id;
  sex?: Sex;
  birthDate?: IsoDate;
  weightKg?: number;
  heightCm?: number;
  activityLevel?: ActivityLevel;
  balanceRules: BalanceRules;
  mealSlots: MealSlotDefinition[];
  /** Lewa/prawa szyna przycisków akcji (FAB). Domyślnie `right`. */
  controlsSide: 'left' | 'right';
  voiceAssistantEnabled: boolean;
  ttsEnabled: boolean;
  ttsRate: number;                 // 0.5–1.5, domyślnie 1
  cookingContinuousListen: boolean;
  updatedAt: Date;
  schemaVersion: number;
}
```

## Wpisy AI (audyt)

```ts
interface AiRequestLog {
  id: Id;
  useCase: 'substitute' | 'voice_intent' | 'recipe_suggestion' | 'recipe_modification' | 'ingredient_label_ocr';
  model: string;
  promptSummary: string;      // bez pełnej treści, żeby nie puchło
  responseSummary: string;
  accepted?: boolean;         // czy użytkownik przyjął sugestię
  tokens?: { input: number; output: number };
  createdAt: Date;
}
```

## Struktura Firestore

```
users/{uid}                                  → UserSettings
users/{uid}/products/{productId}             → Product
users/{uid}/inventoryItems/{itemId}          → InventoryItem
users/{uid}/inventoryTransactions/{txId}     → InventoryTransaction
users/{uid}/equipment/{equipmentId}          → Equipment
users/{uid}/recipes/{recipeId}               → Recipe (kroki i składniki osadzone)
users/{uid}/plannedMeals/{mealId}            → PlannedMeal
users/{uid}/shoppingLists/{listId}           → ShoppingList (pozycje osadzone)
users/{uid}/aiRequests/{requestId}           → AiRequestLog
foodCache/{provider}_{externalId}            → surowa odpowiedź OFF/USDA (współdzielony cache)
```

Uzasadnienie osadzania: `steps`, `ingredients` i `items` są zawsze czytane razem
z rodzicem i nie przekraczają limitu 1 MB na dokument.

## Indeksy Firestore

| Kolekcja | Pola | Zastosowanie |
|---|---|---|
| `products` | `nameNormalized asc` | wyszukiwanie po nazwie |
| `products` | `barcodes array-contains` | skanowanie kodu |
| `products` | `category asc, nameNormalized asc` | listy kategorii |
| `inventoryItems` | `productId asc, expiryDate asc` | agregacja stanu, FEFO |
| `inventoryItems` | `expiryDate asc` | „kończy się termin” |
| `inventoryTransactions` | `productId asc, occurredAt desc` | historia produktu |
| `recipes` | `isFavorite desc, nameNormalized asc` | lista przepisów |
| `recipes` | `isAlwaysReady ==` | kontrola „zawsze gotowy” |
| `plannedMeals` | `date asc, slotIndex asc` | widok kalendarza, prognoza |

## Wersjonowanie i migracje

- `schemaVersion` startuje od `1`.
- Migracje w `src/data/migrations/` — funkcja per wersja, uruchamiana leniwie
  przy odczycie dokumentu i zapisująca zaktualizowany kształt.
- Zmiany łamiące wymagają wpisu w `docs/03-data-model.md` oraz notatki w `plan/roadmap.md`.
