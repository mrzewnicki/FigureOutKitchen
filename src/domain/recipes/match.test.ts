import { ProductStock } from '../inventory/stock';
import {
  BaseUnit,
  Equipment,
  Id,
  InventoryItem,
  Product,
  Recipe,
  RecipeIngredient,
} from '../types';
import { matchRecipe, matchRecipes } from './match';

const TODAY = '2026-08-08';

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
    source: { provider: 'user' },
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
    quantity: { amount, unit: 'g' },
    optional: false,
    ...overrides,
  };
}

function recipe(overrides: Partial<Recipe> & { id: Id; name: string }): Recipe {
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
  nearestExpiry?: string,
): ProductStock {
  return {
    productId,
    canonical: { amount, unit },
    batches: [] as InventoryItem[],
    nearestExpiry,
    unconvertibleBatchIds: [],
  };
}

function equipment(id: Id, isAvailable = true): Equipment {
  return {
    id,
    name: id,
    nameNormalized: id,
    category: 'heat',
    isAvailable,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
    schemaVersion: 1,
  };
}

interface ContextParts {
  recipes?: readonly Recipe[];
  products?: readonly Product[];
  stocks?: readonly ProductStock[];
  equipment?: readonly Equipment[];
}

function context(parts: ContextParts = {}) {
  return {
    recipeById: (id: Id) =>
      (parts.recipes ?? []).find(candidate => candidate.id === id),
    productById: (id: Id) =>
      (parts.products ?? []).find(candidate => candidate.id === id),
    stockOf: (productId: Id) =>
      (parts.stocks ?? []).find(candidate => candidate.productId === productId),
    equipment: parts.equipment ?? [],
    today: TODAY,
  };
}

describe('matchRecipe — kubełki', () => {
  it('READY, gdy wszystkie składniki i sprzęt są dostępne', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Kasza',
      ingredients: [ingredient('i1', 'groats', 200)],
      equipmentIds: ['stove'],
    });

    const result = matchRecipe(
      dish,
      context({
        products: [product('groats')],
        stocks: [stock('groats', 500)],
        equipment: [equipment('stove')],
      }),
    );

    expect(result.bucket).toBe('READY');
    expect(result.missing).toEqual([]);
    expect(result.coverage).toBe(1);
  });

  it('ALMOST, gdy brakuje od jednego do trzech składników', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [
        ingredient('i1', 'a', 100),
        ingredient('i2', 'b', 100),
        ingredient('i3', 'c', 100),
        ingredient('i4', 'd', 100),
      ],
    });

    const result = matchRecipe(
      dish,
      context({
        products: [product('a'), product('b'), product('c'), product('d')],
        stocks: [stock('a', 100), stock('b', 100)],
      }),
    );

    expect(result.bucket).toBe('ALMOST');
    expect(result.missing).toHaveLength(2);
    expect(result.coverage).toBeCloseTo(0.5);
  });

  it('NOT_AVAILABLE, gdy brakuje więcej niż trzech składników', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [
        ingredient('i1', 'a', 100),
        ingredient('i2', 'b', 100),
        ingredient('i3', 'c', 100),
        ingredient('i4', 'd', 100),
      ],
    });

    const result = matchRecipe(
      dish,
      context({
        products: [product('a'), product('b'), product('c'), product('d')],
      }),
    );

    expect(result.bucket).toBe('NOT_AVAILABLE');
    expect(result.missing).toHaveLength(4);
  });

  it('brak sprzętu wyklucza READY i obniża wynik', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [ingredient('i1', 'a', 100)],
      equipmentIds: ['blender'],
    });
    const parts = {
      products: [product('a')],
      stocks: [stock('a', 500)],
    };

    const withTool = matchRecipe(
      dish,
      context({ ...parts, equipment: [equipment('blender')] }),
    );
    const withoutTool = matchRecipe(
      dish,
      context({ ...parts, equipment: [equipment('blender', false)] }),
    );

    expect(withTool.bucket).toBe('READY');
    expect(withoutTool.bucket).toBe('NOT_AVAILABLE');
    expect(withoutTool.missingEquipmentIds).toEqual(['blender']);
    expect(withoutTool.score).toBeLessThan(withTool.score);
  });

  it('liczy brakującą ilość, nie tylko fakt braku', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [ingredient('i1', 'a', 500)],
    });

    const result = matchRecipe(
      dish,
      context({ products: [product('a')], stocks: [stock('a', 200)] }),
    );

    expect(result.missing[0]?.shortage).toEqual({ amount: 300, unit: 'g' });
  });

  it('skaluje zapotrzebowanie do wybranej liczby porcji', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      defaultServings: 2,
      ingredients: [ingredient('i1', 'a', 100)],
    });
    const parts = { products: [product('a')], stocks: [stock('a', 150)] };

    expect(matchRecipe(dish, context(parts)).bucket).toBe('READY');
    expect(matchRecipe(dish, context(parts), { servings: 4 }).bucket).toBe(
      'ALMOST',
    );
  });

  it('pomija składniki opcjonalne, dopóki nie zostaną włączone', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [
        ingredient('i1', 'a', 100),
        ingredient('i2', 'b', 100, { optional: true }),
      ],
    });
    const parts = {
      products: [product('a'), product('b')],
      stocks: [stock('a', 100)],
    };

    expect(matchRecipe(dish, context(parts)).bucket).toBe('READY');
    expect(
      matchRecipe(dish, context(parts), { includeOptional: true }).bucket,
    ).toBe('ALMOST');
  });
});

describe('matchRecipe — składniki nieustalone', () => {
  it('składnik tekstowy nie liczy się jako brak, ale jest raportowany', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [
        ingredient('i1', 'a', 100),
        ingredient('i2', undefined, 1, { freeText: 'szczypta soli' }),
      ],
    });

    const result = matchRecipe(
      dish,
      context({ products: [product('a')], stocks: [stock('a', 100)] }),
    );

    expect(result.bucket).toBe('READY');
    expect(result.unknown).toEqual([
      { ingredientId: 'i2', label: 'szczypta soli', reason: 'no_product' },
    ]);
    expect(result.coverage).toBeCloseTo(0.5);
  });

  it('brak danych do konwersji zgłasza jako nieustalony', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [
        ingredient('i1', 'flour', 2, {
          quantity: { amount: 2, unit: 'piece' },
        }),
      ],
    });

    const result = matchRecipe(
      dish,
      context({
        products: [product('flour')],
        stocks: [stock('flour', 1000)],
      }),
    );

    expect(result.unknown[0]).toMatchObject({
      productId: 'flour',
      reason: 'no_conversion',
    });
    expect(result.missing).toEqual([]);
  });

  it('przelicza sztuki na gramy, gdy produkt ma gramaturę sztuki', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Kanapki',
      ingredients: [
        ingredient('i1', 'roll', 6, { quantity: { amount: 6, unit: 'piece' } }),
      ],
    });

    const result = matchRecipe(
      dish,
      context({
        products: [product('roll', { measurement: { piece: { grams: 60 } } })],
        stocks: [stock('roll', 300)],
      }),
    );

    expect(result.bucket).toBe('ALMOST');
    expect(result.missing[0]?.shortage.amount).toBeCloseTo(60);
  });
});

describe('matchRecipe — kompozycja i ranking', () => {
  it('uwzględnia składniki przepisu bazowego', () => {
    const base = recipe({
      id: 'base',
      name: 'Ciasto',
      kind: 'base',
      ingredients: [ingredient('b1', 'flour', 300)],
    });
    const dish = recipe({
      id: 'dish',
      name: 'Pizza',
      baseRecipeIds: ['base'],
      ingredients: [ingredient('d1', 'cheese', 100)],
    });

    const result = matchRecipe(
      dish,
      context({
        recipes: [base, dish],
        products: [product('flour'), product('cheese')],
        stocks: [stock('cheese', 200)],
      }),
    );

    expect(result.missing.map(entry => entry.productId)).toEqual(['flour']);
  });

  it('błędna kompozycja nie trafia do READY i jest oznaczona', () => {
    const first = recipe({ id: 'a', name: 'A', baseRecipeIds: ['b'] });
    const second = recipe({ id: 'b', name: 'B', baseRecipeIds: ['a'] });

    const result = matchRecipe(first, context({ recipes: [first, second] }));

    expect(result.bucket).toBe('NOT_AVAILABLE');
    expect(result.compositionError).toBe('cycle');
  });

  it('ulubiony wygrywa z nieulubionym przy równym pokryciu', () => {
    const plain = recipe({
      id: 'r1',
      name: 'Zwykły',
      ingredients: [ingredient('i1', 'a', 100)],
    });
    const favorite = recipe({
      id: 'r2',
      name: 'Ulubiony',
      isFavorite: true,
      ingredients: [ingredient('i1', 'a', 100)],
    });

    const results = matchRecipes(
      [plain, favorite],
      context({ products: [product('a')], stocks: [stock('a', 500)] }),
    );

    expect(results.map(entry => entry.recipe.id)).toEqual(['r2', 'r1']);
  });

  it('przepis zużywający produkt bliski terminu jest wyżej', () => {
    const urgent = recipe({
      id: 'r1',
      name: 'Pilny',
      ingredients: [ingredient('i1', 'a', 100)],
    });
    const relaxed = recipe({
      id: 'r2',
      name: 'Spokojny',
      ingredients: [ingredient('i1', 'b', 100)],
    });

    const results = matchRecipes(
      [relaxed, urgent],
      context({
        products: [product('a'), product('b')],
        stocks: [
          stock('a', 500, 'g', '2026-08-09'),
          stock('b', 500, 'g', '2026-12-01'),
        ],
      }),
    );

    expect(results[0]?.recipe.id).toBe('r1');
    expect(results[0]?.expiryUrgency).toBeGreaterThan(0);
    expect(results[1]?.expiryUrgency).toBe(0);
  });

  it('kubełki wychodzą w kolejności READY, ALMOST, NOT_AVAILABLE', () => {
    const ready = recipe({
      id: 'ready',
      name: 'Gotowe',
      ingredients: [ingredient('i1', 'a', 100)],
    });
    const almost = recipe({
      id: 'almost',
      name: 'Prawie',
      ingredients: [ingredient('i1', 'a', 100), ingredient('i2', 'b', 100)],
    });
    const nope = recipe({
      id: 'nope',
      name: 'Brak',
      ingredients: [
        ingredient('i1', 'b', 100),
        ingredient('i2', 'c', 100),
        ingredient('i3', 'd', 100),
        ingredient('i4', 'e', 100),
      ],
    });

    const results = matchRecipes(
      [nope, almost, ready],
      context({
        products: ['a', 'b', 'c', 'd', 'e'].map(id => product(id)),
        stocks: [stock('a', 500)],
      }),
    );

    expect(results.map(entry => entry.bucket)).toEqual([
      'READY',
      'ALMOST',
      'NOT_AVAILABLE',
    ]);
  });
});
