import {Id, Recipe, RecipeIngredient, RecipeStep} from '../types';
import {compositionDepth, detectCycle, expandRecipe} from './expand';

function ingredient(id: string, productId?: string): RecipeIngredient {
  return {
    id,
    productId,
    quantity: {amount: 100, unit: 'g'},
    optional: false,
  };
}

function step(id: string, order: number, description: string): RecipeStep {
  return {id, order, description, notes: [], equipmentIds: []};
}

function recipe(overrides: Partial<Recipe> & {id: Id; name: string}): Recipe {
  return {
    nameNormalized: overrides.name,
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

function lookup(recipes: readonly Recipe[]) {
  return (id: Id) => recipes.find(candidate => candidate.id === id);
}

describe('expandRecipe', () => {
  it('zwraca przepis bez baz w niezmienionej postaci', () => {
    const dish = recipe({
      id: 'dish',
      name: 'Naleśniki',
      ingredients: [ingredient('i1', 'flour')],
      steps: [step('s1', 1, 'Wymieszaj')],
    });

    const result = expandRecipe(dish, lookup([dish]));

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.ingredients).toHaveLength(1);
    expect(result.value.ingredients[0]?.fromRecipeId).toBeUndefined();
    expect(result.value.steps.map(entry => entry.order)).toEqual([1]);
    expect(result.value.baseRecipes).toEqual([]);
  });

  it('wstawia składniki i kroki bazy przed własnymi i przenumerowuje kroki', () => {
    const base = recipe({
      id: 'base',
      name: 'Ciasto',
      kind: 'base',
      ingredients: [ingredient('b1', 'flour')],
      steps: [step('bs1', 1, 'Zagnieć'), step('bs2', 2, 'Odstaw')],
      equipmentIds: ['bowl'],
    });
    const dish = recipe({
      id: 'dish',
      name: 'Pizza',
      baseRecipeIds: ['base'],
      ingredients: [ingredient('d1', 'cheese')],
      steps: [step('ds1', 1, 'Upiecz')],
      equipmentIds: ['oven'],
    });

    const result = expandRecipe(dish, lookup([base, dish]));

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.ingredients.map(entry => entry.id)).toEqual(['b1', 'd1']);
    expect(result.value.ingredients[0]?.fromRecipeName).toBe('Ciasto');
    expect(result.value.steps.map(entry => entry.description)).toEqual([
      'Zagnieć',
      'Odstaw',
      'Upiecz',
    ]);
    expect(result.value.steps.map(entry => entry.order)).toEqual([1, 2, 3]);
    expect(result.value.equipmentIds).toEqual(['bowl', 'oven']);
    expect(result.value.baseRecipes.map(entry => entry.id)).toEqual(['base']);
  });

  it('liczy tę samą bazę raz, nawet gdy pojawia się dwa razy', () => {
    const base = recipe({
      id: 'sauce',
      name: 'Sos',
      kind: 'base',
      ingredients: [ingredient('s1', 'tomato')],
    });
    const middle = recipe({
      id: 'middle',
      name: 'Baza z sosem',
      kind: 'base',
      baseRecipeIds: ['sauce'],
    });
    const dish = recipe({
      id: 'dish',
      name: 'Danie',
      baseRecipeIds: ['sauce', 'middle'],
    });

    const result = expandRecipe(dish, lookup([base, middle, dish]));

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.ingredients.map(entry => entry.id)).toEqual(['s1']);
  });

  it('zgłasza cykl zamiast zapętlić się', () => {
    const first = recipe({id: 'a', name: 'A', baseRecipeIds: ['b']});
    const second = recipe({id: 'b', name: 'B', baseRecipeIds: ['a']});

    const result = expandRecipe(first, lookup([first, second]));

    expect(result).toEqual({ok: false, error: {code: 'cycle', recipeId: 'a'}});
  });

  it('zgłasza brakującą bazę', () => {
    const dish = recipe({id: 'dish', name: 'Danie', baseRecipeIds: ['ghost']});

    const result = expandRecipe(dish, lookup([dish]));

    expect(result).toEqual({
      ok: false,
      error: {code: 'missing_base', recipeId: 'ghost'},
    });
  });

  it('zgłasza przekroczenie dopuszczalnej głębokości', () => {
    const level4 = recipe({id: 'l4', name: 'L4', kind: 'base'});
    const level3 = recipe({
      id: 'l3',
      name: 'L3',
      kind: 'base',
      baseRecipeIds: ['l4'],
    });
    const level2 = recipe({
      id: 'l2',
      name: 'L2',
      kind: 'base',
      baseRecipeIds: ['l3'],
    });
    const level1 = recipe({id: 'l1', name: 'L1', baseRecipeIds: ['l2']});

    const result = expandRecipe(
      level1,
      lookup([level1, level2, level3, level4]),
    );

    expect(result).toEqual({ok: false, error: {code: 'too_deep', recipeId: 'l4'}});
  });
});

describe('detectCycle', () => {
  it('wykrywa powrót do edytowanego przepisu', () => {
    const base = recipe({id: 'base', name: 'Baza', baseRecipeIds: ['dish']});

    expect(detectCycle('dish', ['base'], lookup([base]))).toBe(true);
  });

  it('przechodzi dla poprawnego drzewa', () => {
    const base = recipe({id: 'base', name: 'Baza', kind: 'base'});

    expect(detectCycle('dish', ['base'], lookup([base]))).toBe(false);
  });

  it('nie zapętla się na cyklu między bazami', () => {
    const first = recipe({id: 'a', name: 'A', baseRecipeIds: ['b']});
    const second = recipe({id: 'b', name: 'B', baseRecipeIds: ['a']});

    expect(detectCycle('dish', ['a'], lookup([first, second]))).toBe(false);
  });
});

describe('compositionDepth', () => {
  it('zwraca zero bez baz', () => {
    expect(compositionDepth([], lookup([]))).toBe(0);
  });

  it('liczy najdłuższą gałąź', () => {
    const deep = recipe({id: 'deep', name: 'Deep', kind: 'base'});
    const middle = recipe({
      id: 'middle',
      name: 'Middle',
      kind: 'base',
      baseRecipeIds: ['deep'],
    });
    const shallow = recipe({id: 'shallow', name: 'Shallow', kind: 'base'});

    expect(
      compositionDepth(
        ['middle', 'shallow'],
        lookup([deep, middle, shallow]),
      ),
    ).toBe(2);
  });
});
