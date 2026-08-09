import {ProductStock} from '../inventory/stock';
import {
  BaseUnit,
  Id,
  InventoryItem,
  IsoDate,
  PlannedMeal,
  PlannedMealEntry,
  Product,
  Recipe,
  RecipeIngredient,
} from '../types';
import {alwaysReadyRequirements} from './alwaysReady';
import {forecast} from './forecast';

const TODAY: IsoDate = '2026-08-10';
const MONDAY: IsoDate = '2026-08-10';
const TUESDAY: IsoDate = '2026-08-11';

function product(id: Id, overrides: Partial<Product> = {}): Product {
  return {
    id,
    name: id,
    nameNormalized: id,
    aliases: [],
    category: 'other',
    defaultUnit: 'g',
    measurement: {},
    nutritionBasis: 'per_100g',
    barcodes: [],
    source: {provider: 'user'},
    tags: [],
    allergens: [],
    isArchived: false,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
    schemaVersion: 1,
    ...overrides,
  };
}

function ingredient(
  id: string,
  productId: string | undefined,
  amount: number,
  overrides: Partial<RecipeIngredient> = {},
): RecipeIngredient {
  return {
    id,
    productId,
    quantity: {amount, unit: 'g'},
    optional: false,
    ...overrides,
  };
}

function recipe(overrides: Partial<Recipe> & {id: Id; name: string}): Recipe {
  return {
    nameNormalized: overrides.name.toLowerCase(),
    kind: 'complete',
    tags: [],
    photos: [],
    baseRecipeIds: [],
    ingredients: [],
    equipmentIds: [],
    steps: [],
    notes: [],
    defaultServings: 2,
    isFavorite: false,
    isAlwaysReady: false,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
    schemaVersion: 1,
    ...overrides,
  };
}

function stock(
  productId: Id,
  amount: number,
  unit: BaseUnit = 'g',
): ProductStock {
  return {
    productId,
    canonical: {amount, unit},
    batches: [] as InventoryItem[],
    unconvertibleBatchIds: [],
  };
}

function meal(
  overrides: Partial<PlannedMeal> & {
    id: Id;
    date: IsoDate;
    entries: PlannedMealEntry[];
  },
): PlannedMeal {
  return {
    slotIndex: 0,
    status: 'planned',
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
    schemaVersion: 1,
    ...overrides,
  };
}

function context(parts: {
  recipes?: readonly Recipe[];
  products?: readonly Product[];
  stocks?: readonly ProductStock[];
}) {
  return {
    recipeById: (id: Id) =>
      (parts.recipes ?? []).find(candidate => candidate.id === id),
    productById: (id: Id) =>
      (parts.products ?? []).find(candidate => candidate.id === id),
    stockOf: (productId: Id) =>
      (parts.stocks ?? []).find(candidate => candidate.productId === productId),
  };
}

describe('forecast — scenariusz z bułkami', () => {
  it('2 bułki w stanie, pon. śniadanie 2 covered, wt. śniadanie 2 missing z brakiem 2', () => {
    const roll = product('roll', {
      name: 'Bułka',
      defaultUnit: 'piece',
      measurement: {piece: {grams: 60}},
    });

    const monday = meal({
      id: 'meal-mon',
      date: MONDAY,
      slotIndex: 0,
      entries: [
        {
          id: 'e1',
          type: 'product',
          refId: 'roll',
          quantity: {amount: 2, unit: 'piece'},
        },
      ],
    });
    const tuesday = meal({
      id: 'meal-tue',
      date: TUESDAY,
      slotIndex: 0,
      entries: [
        {
          id: 'e2',
          type: 'product',
          refId: 'roll',
          quantity: {amount: 2, unit: 'piece'},
        },
      ],
    });

    const result = forecast({
      range: {from: MONDAY, to: TUESDAY},
      today: TODAY,
      plannedMeals: [tuesday, monday],
      stock: [stock('roll', 2, 'piece')],
      context: context({products: [roll]}),
    });

    expect(result.perMeal.get('meal-mon')).toBe('covered');
    expect(result.perMeal.get('meal-tue')).toBe('missing');

    const shortage = result.shortages.get('roll');
    expect(shortage?.total).toEqual({amount: 2, unit: 'piece'});
    expect(shortage?.firstShortDate).toBe(TUESDAY);
    expect(shortage?.perMeal).toEqual([
      {mealId: 'meal-tue', short: {amount: 2, unit: 'piece'}},
    ]);
  });
});

describe('forecast', () => {
  it('posiłek cooked nie konsumuje zapasu ponownie (bez podwójnego liczenia)', () => {
    const roll = product('roll', {
      defaultUnit: 'piece',
      measurement: {piece: {grams: 60}},
    });

    const cooked = meal({
      id: 'cooked',
      date: MONDAY,
      slotIndex: 0,
      status: 'cooked',
      entries: [
        {
          id: 'e1',
          type: 'product',
          refId: 'roll',
          quantity: {amount: 2, unit: 'piece'},
        },
      ],
    });
    const planned = meal({
      id: 'planned',
      date: TUESDAY,
      slotIndex: 0,
      entries: [
        {
          id: 'e2',
          type: 'product',
          refId: 'roll',
          quantity: {amount: 2, unit: 'piece'},
        },
      ],
    });

    const result = forecast({
      range: {from: MONDAY, to: TUESDAY},
      today: TODAY,
      plannedMeals: [cooked, planned],
      stock: [stock('roll', 2, 'piece')],
      context: context({products: [roll]}),
    });

    expect(result.perMeal.has('cooked')).toBe(false);
    expect(result.perMeal.get('planned')).toBe('covered');
    expect(result.shortages.size).toBe(0);
  });

  it('posiłek skipped nie konsumuje zapasu', () => {
    const flour = product('flour');
    const skipped = meal({
      id: 'skipped',
      date: MONDAY,
      status: 'skipped',
      entries: [
        {
          id: 'e1',
          type: 'product',
          refId: 'flour',
          quantity: {amount: 500, unit: 'g'},
        },
      ],
    });
    const later = meal({
      id: 'later',
      date: TUESDAY,
      entries: [
        {
          id: 'e2',
          type: 'product',
          refId: 'flour',
          quantity: {amount: 400, unit: 'g'},
        },
      ],
    });

    const result = forecast({
      range: {from: MONDAY, to: TUESDAY},
      today: TODAY,
      plannedMeals: [skipped, later],
      stock: [stock('flour', 400)],
      context: context({products: [flour]}),
    });

    expect(result.perMeal.get('later')).toBe('covered');
  });

  it('freeText / brak productId ⇒ status unknown, bez fałszywego missing', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Sałatka',
      defaultServings: 1,
      ingredients: [
        ingredient('i1', undefined, 1, {
          freeText: 'szczypta soli',
          quantity: {amount: 1, unit: 'piece'},
        }),
      ],
    });
    const planned = meal({
      id: 'm1',
      date: MONDAY,
      entries: [{id: 'e1', type: 'recipe', refId: 'r1', servings: 1}],
    });

    const result = forecast({
      range: {from: MONDAY, to: MONDAY},
      today: TODAY,
      plannedMeals: [planned],
      context: context({recipes: [dish]}),
    });

    expect(result.perMeal.get('m1')).toBe('unknown');
    expect(result.shortages.size).toBe(0);
  });

  it('błąd konwersji ⇒ unknown, nie missing', () => {
    const oil = product('oil', {
      defaultUnit: 'ml',
      measurement: {},
    });
    const dish = recipe({
      id: 'r1',
      name: 'Sos',
      defaultServings: 1,
      ingredients: [
        ingredient('i1', 'oil', 100, {quantity: {amount: 100, unit: 'g'}}),
      ],
    });
    const planned = meal({
      id: 'm1',
      date: MONDAY,
      entries: [{id: 'e1', type: 'recipe', refId: 'r1', servings: 1}],
    });

    const result = forecast({
      range: {from: MONDAY, to: MONDAY},
      today: TODAY,
      plannedMeals: [planned],
      stock: [stock('oil', 500, 'ml')],
      context: context({recipes: [dish], products: [oil]}),
    });

    expect(result.perMeal.get('m1')).toBe('unknown');
    expect(result.shortages.size).toBe(0);
  });

  it('fromLeftoverOfMealId nie generuje zapotrzebowania', () => {
    const flour = product('flour');
    const original = meal({
      id: 'original',
      date: MONDAY,
      entries: [
        {
          id: 'e1',
          type: 'product',
          refId: 'flour',
          quantity: {amount: 400, unit: 'g'},
        },
      ],
    });
    const leftover = meal({
      id: 'leftover',
      date: TUESDAY,
      entries: [
        {
          id: 'e2',
          type: 'product',
          refId: 'flour',
          quantity: {amount: 400, unit: 'g'},
          fromLeftoverOfMealId: 'original',
        },
      ],
    });

    const result = forecast({
      range: {from: MONDAY, to: TUESDAY},
      today: TODAY,
      plannedMeals: [original, leftover],
      stock: [stock('flour', 400)],
      context: context({products: [flour]}),
    });

    expect(result.perMeal.get('original')).toBe('covered');
    expect(result.perMeal.get('leftover')).toBe('covered');
    expect(result.shortages.size).toBe(0);
    expect(result.finalBalances.get('flour')?.amount).toBeCloseTo(0);
  });

  it('pusty zakres / brak planu ⇒ puste wyniki', () => {
    const result = forecast({
      range: {from: MONDAY, to: TUESDAY},
      today: TODAY,
      plannedMeals: [],
      stock: [stock('flour', 100)],
      context: context({products: [product('flour')]}),
    });

    expect(result.perMeal.size).toBe(0);
    expect(result.shortages.size).toBe(0);
    expect(result.balanceTimeline).toEqual([]);
  });

  it('pomija posiłki z datą wcześniejszą niż today', () => {
    const flour = product('flour');
    const past = meal({
      id: 'past',
      date: '2026-08-09',
      entries: [
        {
          id: 'e1',
          type: 'product',
          refId: 'flour',
          quantity: {amount: 500, unit: 'g'},
        },
      ],
    });
    const future = meal({
      id: 'future',
      date: MONDAY,
      entries: [
        {
          id: 'e2',
          type: 'product',
          refId: 'flour',
          quantity: {amount: 200, unit: 'g'},
        },
      ],
    });

    const result = forecast({
      range: {from: '2026-08-09', to: MONDAY},
      today: TODAY,
      plannedMeals: [past, future],
      stock: [stock('flour', 200)],
      context: context({products: [flour]}),
    });

    expect(result.perMeal.has('past')).toBe(false);
    expect(result.perMeal.get('future')).toBe('covered');
    expect(result.shortages.size).toBe(0);
  });

  it('kolejność slotów tego samego dnia: wcześniejszy slot ma pierwszeństwo', () => {
    const flour = product('flour');
    const breakfast = meal({
      id: 'breakfast',
      date: MONDAY,
      slotIndex: 0,
      entries: [
        {
          id: 'e1',
          type: 'product',
          refId: 'flour',
          quantity: {amount: 300, unit: 'g'},
        },
      ],
    });
    const lunch = meal({
      id: 'lunch',
      date: MONDAY,
      slotIndex: 1,
      entries: [
        {
          id: 'e2',
          type: 'product',
          refId: 'flour',
          quantity: {amount: 300, unit: 'g'},
        },
      ],
    });

    const result = forecast({
      range: {from: MONDAY, to: MONDAY},
      today: TODAY,
      plannedMeals: [lunch, breakfast],
      stock: [stock('flour', 300)],
      context: context({products: [flour]}),
    });

    expect(result.perMeal.get('breakfast')).toBe('covered');
    expect(result.perMeal.get('lunch')).toBe('missing');
    expect(result.shortages.get('flour')?.perMeal[0]?.mealId).toBe('lunch');
  });

  it('rozwija przepis ze skalowaniem porcji', () => {
    const flour = product('flour');
    const dish = recipe({
      id: 'r1',
      name: 'Chleb',
      defaultServings: 2,
      ingredients: [ingredient('i1', 'flour', 100)],
    });
    const planned = meal({
      id: 'm1',
      date: MONDAY,
      entries: [{id: 'e1', type: 'recipe', refId: 'r1', servings: 6}],
    });

    const result = forecast({
      range: {from: MONDAY, to: MONDAY},
      today: TODAY,
      plannedMeals: [planned],
      stock: [stock('flour', 200)],
      context: context({recipes: [dish], products: [flour]}),
    });

    expect(result.perMeal.get('m1')).toBe('missing');
    expect(result.shortages.get('flour')?.total.amount).toBeCloseTo(100);
  });

  it('buduje balanceTimeline na koniec dnia', () => {
    const flour = product('flour');
    const mon = meal({
      id: 'mon',
      date: MONDAY,
      entries: [
        {
          id: 'e1',
          type: 'product',
          refId: 'flour',
          quantity: {amount: 100, unit: 'g'},
        },
      ],
    });
    const tue = meal({
      id: 'tue',
      date: TUESDAY,
      entries: [
        {
          id: 'e2',
          type: 'product',
          refId: 'flour',
          quantity: {amount: 50, unit: 'g'},
        },
      ],
    });

    const result = forecast({
      range: {from: MONDAY, to: TUESDAY},
      today: TODAY,
      plannedMeals: [mon, tue],
      stock: [stock('flour', 200)],
      context: context({products: [flour]}),
    });

    expect(result.balanceTimeline).toHaveLength(2);
    expect(result.balanceTimeline[0]?.date).toBe(MONDAY);
    expect(result.balanceTimeline[0]?.balances.get('flour')?.amount).toBeCloseTo(
      100,
    );
    expect(result.balanceTimeline[1]?.date).toBe(TUESDAY);
    expect(result.balanceTimeline[1]?.balances.get('flour')?.amount).toBeCloseTo(
      50,
    );
  });

  it('gdy brak i unknown w tym samym posiłku — missing ma pierwszeństwo', () => {
    const flour = product('flour');
    const dish = recipe({
      id: 'r1',
      name: 'Mix',
      defaultServings: 1,
      ingredients: [
        ingredient('i1', 'flour', 500),
        ingredient('i2', undefined, 1, {
          freeText: 'sól',
          quantity: {amount: 1, unit: 'piece'},
        }),
      ],
    });
    const planned = meal({
      id: 'm1',
      date: MONDAY,
      entries: [{id: 'e1', type: 'recipe', refId: 'r1', servings: 1}],
    });

    const result = forecast({
      range: {from: MONDAY, to: MONDAY},
      today: TODAY,
      plannedMeals: [planned],
      stock: [stock('flour', 100)],
      context: context({recipes: [dish], products: [flour]}),
    });

    expect(result.perMeal.get('m1')).toBe('missing');
    expect(result.shortages.get('flour')?.total.amount).toBeCloseTo(400);
  });
});

describe('alwaysReadyRequirements', () => {
  it('liczy rezerwę po bilansie z prognozy — plan ma pierwszeństwo', () => {
    const flour = product('flour');
    const plannedDish = recipe({
      id: 'plan',
      name: 'Plan',
      defaultServings: 1,
      ingredients: [ingredient('i1', 'flour', 400)],
    });
    const reserve = recipe({
      id: 'reserve',
      name: 'Rezerwa',
      defaultServings: 1,
      isAlwaysReady: true,
      ingredients: [ingredient('i1', 'flour', 200)],
    });
    const planned = meal({
      id: 'm1',
      date: MONDAY,
      entries: [{id: 'e1', type: 'recipe', refId: 'plan', servings: 1}],
    });

    const forecastResult = forecast({
      range: {from: MONDAY, to: MONDAY},
      today: TODAY,
      plannedMeals: [planned],
      stock: [stock('flour', 400)],
      context: context({
        recipes: [plannedDish, reserve],
        products: [flour],
      }),
    });

    const ready = alwaysReadyRequirements({
      recipes: [reserve],
      balancesAfterForecast: forecastResult.finalBalances,
      context: {
        recipeById: id => (id === 'reserve' ? reserve : undefined),
        productById: id => (id === 'flour' ? flour : undefined),
      },
    });

    expect(ready.requirements).toHaveLength(1);
    expect(ready.requirements[0]?.shortage.amount).toBeCloseTo(200);
    expect(ready.requirements[0]?.sources[0]?.kind).toBe('always_ready');
  });

  it('sprawdza jedną porcję niezależnie od defaultServings', () => {
    const flour = product('flour');
    const reserve = recipe({
      id: 'reserve',
      name: 'Rezerwa',
      defaultServings: 4,
      isAlwaysReady: true,
      ingredients: [ingredient('i1', 'flour', 400)],
    });

    const ready = alwaysReadyRequirements({
      recipes: [reserve],
      balancesAfterForecast: new Map(),
      context: {
        recipeById: () => undefined,
        productById: id => (id === 'flour' ? flour : undefined),
      },
    });

    expect(ready.requirements[0]?.shortage.amount).toBeCloseTo(100);
  });
});
