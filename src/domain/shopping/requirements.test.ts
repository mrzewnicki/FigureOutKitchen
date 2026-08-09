import {ProductStock} from '../inventory/stock';
import {
  BaseUnit,
  Id,
  InventoryItem,
  Product,
  Recipe,
  RecipeIngredient,
} from '../types';
import {buildShoppingItems} from './buildList';
import {computeRequirements} from './requirements';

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

describe('computeRequirements', () => {
  it('nie zgłasza braków, gdy zapas wystarcza', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [ingredient('i1', 'flour', 200)],
    });

    const result = computeRequirements({
      selections: [{recipe: dish}],
      context: context({
        products: [product('flour')],
        stocks: [stock('flour', 500)],
      }),
    });

    expect(result.requirements).toEqual([]);
  });

  it('zgłasza brak tylko w brakującej części', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [ingredient('i1', 'flour', 500)],
    });

    const result = computeRequirements({
      selections: [{recipe: dish}],
      context: context({
        products: [product('flour')],
        stocks: [stock('flour', 200)],
      }),
    });

    expect(result.requirements[0]?.shortage).toEqual({amount: 300, unit: 'g'});
  });

  it('dwa przepisy dzielą wspólny zapas — przykład z bułkami', () => {
    const roll = product('roll', {
      defaultUnit: 'piece',
      measurement: {piece: {grams: 60}},
    });
    const monday = recipe({
      id: 'monday',
      name: 'Poniedziałek',
      defaultServings: 1,
      ingredients: [
        ingredient('i1', 'roll', 2, {quantity: {amount: 2, unit: 'piece'}}),
      ],
    });
    const tuesday = recipe({
      id: 'tuesday',
      name: 'Wtorek',
      defaultServings: 1,
      ingredients: [
        ingredient('i1', 'roll', 2, {quantity: {amount: 2, unit: 'piece'}}),
      ],
    });

    const result = computeRequirements({
      selections: [{recipe: monday}, {recipe: tuesday}],
      context: context({products: [roll], stocks: [stock('roll', 2, 'piece')]}),
    });

    expect(result.requirements).toHaveLength(1);
    expect(result.requirements[0]?.shortage).toEqual({
      amount: 2,
      unit: 'piece',
    });
    expect(result.requirements[0]?.sources).toEqual([
      {
        kind: 'meal',
        recipeId: 'tuesday',
        recipeName: 'Wtorek',
        shortage: {amount: 2, unit: 'piece'},
      },
    ]);
  });

  it('skaluje zapotrzebowanie do wybranej liczby porcji', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      defaultServings: 2,
      ingredients: [ingredient('i1', 'flour', 100)],
    });

    const result = computeRequirements({
      selections: [{recipe: dish, servings: 6}],
      context: context({products: [product('flour')]}),
    });

    expect(result.requirements[0]?.shortage.amount).toBeCloseTo(300);
  });

  it('pomija składniki opcjonalne', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [ingredient('i1', 'flour', 100, {optional: true})],
    });

    const result = computeRequirements({
      selections: [{recipe: dish}],
      context: context({products: [product('flour')]}),
    });

    expect(result.requirements).toEqual([]);
  });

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

    const result = computeRequirements({
      selections: [{recipe: dish}],
      context: context({
        recipes: [base, dish],
        products: [product('flour'), product('cheese')],
      }),
    });

    expect(result.requirements.map(entry => entry.productId).sort()).toEqual([
      'cheese',
      'flour',
    ]);
  });

  it('rezerwa „Zawsze gotowy" liczy się po planie', () => {
    const dish = recipe({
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

    const result = computeRequirements({
      selections: [{recipe: dish}],
      alwaysReadyRecipes: [reserve],
      context: context({
        products: [product('flour')],
        stocks: [stock('flour', 400)],
      }),
    });

    expect(result.requirements[0]?.shortage.amount).toBeCloseTo(200);
    expect(result.requirements[0]?.sources[0]?.kind).toBe('always_ready');
  });

  it('„Zawsze gotowy" sprawdza jedną porcję niezależnie od domyślnej liczby', () => {
    const reserve = recipe({
      id: 'reserve',
      name: 'Rezerwa',
      defaultServings: 4,
      isAlwaysReady: true,
      ingredients: [ingredient('i1', 'flour', 400)],
    });

    const result = computeRequirements({
      selections: [],
      alwaysReadyRecipes: [reserve],
      context: context({products: [product('flour')]}),
    });

    expect(result.requirements[0]?.shortage.amount).toBeCloseTo(100);
  });

  it('składnik tekstowy trafia do nieustalonych, nie do braków', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [
        ingredient('i1', undefined, 1, {
          freeText: 'szczypta soli',
          quantity: {amount: 1, unit: 'piece'},
        }),
      ],
    });

    const result = computeRequirements({
      selections: [{recipe: dish}],
      context: context({}),
    });

    expect(result.requirements).toEqual([]);
    expect(result.unresolved[0]).toMatchObject({
      label: 'szczypta soli',
      reason: 'no_product',
    });
  });

  it('zgłasza przepis z błędną kompozycją', () => {
    const first = recipe({id: 'a', name: 'A', baseRecipeIds: ['b']});
    const second = recipe({id: 'b', name: 'B', baseRecipeIds: ['a']});

    const result = computeRequirements({
      selections: [{recipe: first}],
      context: context({recipes: [first, second]}),
    });

    expect(result.brokenRecipeIds).toEqual(['a']);
  });
});

describe('buildShoppingItems', () => {
  it('zaokrągla braki i przenosi kategorię oraz źródła', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Chleb',
      ingredients: [ingredient('i1', 'flour', 1200)],
    });
    const flour = product('flour', {
      category: 'baking',
      measurement: {package: {amount: 500, unit: 'g'}},
    });

    let counter = 0;
    const items = buildShoppingItems({
      requirements: computeRequirements({
        selections: [{recipe: dish}],
        context: context({products: [flour]}),
      }),
      productById: (id: Id) => (id === 'flour' ? flour : undefined),
      nextId: () => `item-${++counter}`,
    });

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: 'item-1',
      productId: 'flour',
      quantity: {amount: 3, unit: 'package'},
      canonical: {amount: 1500, unit: 'g'},
      category: 'baking',
      isChecked: false,
    });
    expect(items[0]?.sources[0]).toMatchObject({
      kind: 'meal',
      refId: 'r1',
      label: 'Chleb',
    });
  });

  it('dopisuje pozycje tekstowe dla składników bez produktu', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [
        ingredient('i1', undefined, 1, {
          freeText: 'natka pietruszki',
          quantity: {amount: 1, unit: 'piece'},
        }),
      ],
    });

    const items = buildShoppingItems({
      requirements: computeRequirements({
        selections: [{recipe: dish}],
        context: context({}),
      }),
      productById: () => undefined,
      nextId: () => 'item-1',
    });

    expect(items[0]).toMatchObject({
      freeText: 'natka pietruszki',
      category: 'other',
    });
  });

  it('układa pozycje w kolejności kategorii sklepowych', () => {
    const dish = recipe({
      id: 'r1',
      name: 'Danie',
      ingredients: [
        ingredient('i1', 'flour', 100),
        ingredient('i2', 'carrot', 100),
      ],
    });
    const products = [
      product('flour', {category: 'baking'}),
      product('carrot', {category: 'vegetables'}),
    ];

    let counter = 0;
    const items = buildShoppingItems({
      requirements: computeRequirements({
        selections: [{recipe: dish}],
        context: context({products}),
      }),
      productById: (id: Id) => products.find(entry => entry.id === id),
      nextId: () => `item-${++counter}`,
    });

    expect(items.map(item => item.productId)).toEqual(['carrot', 'flour']);
  });
});
