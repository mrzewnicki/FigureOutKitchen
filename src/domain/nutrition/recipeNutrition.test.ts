import {ExpandedIngredient} from '../recipes/expand';
import {Id, Product, Recipe} from '../types';
import {recipeNutrition} from './recipeNutrition';

function product(id: Id, overrides: Partial<Product> = {}): Product {
  return {
    id,
    name: id,
    nameNormalized: id,
    aliases: [],
    category: 'other',
    defaultUnit: 'g',
    measurement: {},
    nutrition: {kcal: 100, protein: 10, fat: 5, carbs: 20},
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
  amount: number,
  overrides: Partial<ExpandedIngredient> = {},
): ExpandedIngredient {
  return {
    id,
    productId: id,
    quantity: {amount, unit: 'g'},
    optional: false,
    ...overrides,
  };
}

const recipe: Recipe = {
  id: 'r1',
  name: 'Danie',
  nameNormalized: 'danie',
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
};

function lookup(products: readonly Product[]) {
  return (id: Id) => products.find(candidate => candidate.id === id);
}

describe('recipeNutrition', () => {
  it('sumuje składniki i dzieli na porcje', () => {
    const products = [product('flour'), product('sugar')];

    const result = recipeNutrition(
      recipe,
      [ingredient('flour', 200), ingredient('sugar', 100)],
      lookup(products),
    );

    expect(result.perRecipe.kcal).toBeCloseTo(300);
    expect(result.perServing.kcal).toBeCloseTo(150);
    expect(result.servings).toBe(2);
    expect(result.coverage).toBe(1);
  });

  it('skaluje liniowo do wybranej liczby porcji', () => {
    const result = recipeNutrition(
      recipe,
      [ingredient('flour', 200)],
      lookup([product('flour')]),
      {servings: 4},
    );

    expect(result.perRecipe.kcal).toBeCloseTo(400);
    expect(result.perServing.kcal).toBeCloseTo(100);
  });

  it('pomija składniki opcjonalne, dopóki nie zostaną włączone', () => {
    const ingredients = [
      ingredient('flour', 100),
      ingredient('butter', 100, {optional: true}),
    ];
    const products = [product('flour'), product('butter')];

    const without = recipeNutrition(recipe, ingredients, lookup(products));
    const with_ = recipeNutrition(recipe, ingredients, lookup(products), {
      includeOptional: true,
    });

    expect(without.perRecipe.kcal).toBeCloseTo(100);
    expect(without.totalIngredients).toBe(1);
    expect(with_.perRecipe.kcal).toBeCloseTo(200);
    expect(with_.totalIngredients).toBe(2);
  });

  it('obniża pokrycie i wskazuje składnik bez produktu', () => {
    const result = recipeNutrition(
      recipe,
      [
        ingredient('flour', 100),
        {
          id: 'i2',
          quantity: {amount: 1, unit: 'piece'},
          optional: false,
          freeText: 'szczypta soli',
        },
      ],
      lookup([product('flour')]),
    );

    expect(result.coverage).toBeCloseTo(0.5);
    expect(result.countedIngredients).toBe(1);
    expect(result.missingData).toEqual([
      {
        ingredientId: 'i2',
        productId: undefined,
        label: 'szczypta soli',
        reason: 'no_product',
      },
    ]);
  });

  it('zgłasza produkt bez danych odżywczych osobnym powodem', () => {
    const result = recipeNutrition(
      recipe,
      [ingredient('flour', 100), ingredient('water', 100)],
      lookup([product('flour'), product('water', {nutrition: undefined})]),
    );

    expect(result.coverage).toBeCloseTo(0.5);
    expect(result.missingData[0]).toMatchObject({
      productId: 'water',
      reason: 'no_data',
    });
  });

  it('przepis bez składników ma pełne pokrycie i zerową sumę', () => {
    const result = recipeNutrition(recipe, [], lookup([]));

    expect(result.coverage).toBe(1);
    expect(result.perRecipe).toEqual({});
  });

  it('sumuje tylko znane pola, nie zerując nieznanych', () => {
    const products = [
      product('flour', {nutrition: {kcal: 100, fiber: 3}}),
      product('sugar', {nutrition: {kcal: 400}}),
    ];

    const result = recipeNutrition(
      recipe,
      [ingredient('flour', 100), ingredient('sugar', 100)],
      lookup(products),
    );

    expect(result.perRecipe.kcal).toBeCloseTo(500);
    expect(result.perRecipe.fiber).toBeCloseTo(3);
  });
});
