import {Id, Recipe, RecipeDraft} from '../types';
import {moveStep, removeStep, renumberSteps} from './steps';
import {validateRecipeDraft} from './validate';

function draft(overrides: Partial<RecipeDraft> = {}): RecipeDraft {
  return {
    name: 'Naleśniki',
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
    ...overrides,
  };
}

function recipe(overrides: Partial<Recipe> & {id: Id; name: string}): Recipe {
  return {
    nameNormalized: overrides.name.toLowerCase(),
    kind: 'base',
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

describe('validateRecipeDraft', () => {
  it('przyjmuje poprawny przepis', () => {
    expect(validateRecipeDraft({draft: draft(), existingRecipes: []})).toEqual(
      [],
    );
  });

  it('wymaga nazwy', () => {
    expect(
      validateRecipeDraft({draft: draft({name: '  '}), existingRecipes: []}),
    ).toContain('name_required');
  });

  it('odrzuca nazwę zajętą po normalizacji', () => {
    const existing = recipe({id: 'r1', name: 'Naleśniki'});
    existing.nameNormalized = 'nalesniki';

    expect(
      validateRecipeDraft({
        draft: draft({name: 'NALEŚNIKI'}),
        existingRecipes: [existing],
      }),
    ).toContain('name_duplicate');
  });

  it('pozwala zapisać ten sam przepis pod jego własną nazwą', () => {
    const existing = recipe({id: 'r1', name: 'Naleśniki'});
    existing.nameNormalized = 'nalesniki';

    expect(
      validateRecipeDraft({
        draft: draft({name: 'Naleśniki'}),
        recipeId: 'r1',
        existingRecipes: [existing],
      }),
    ).toEqual([]);
  });

  it('wymaga co najmniej jednej porcji', () => {
    expect(
      validateRecipeDraft({
        draft: draft({defaultServings: 0}),
        existingRecipes: [],
      }),
    ).toContain('servings_too_low');
  });

  it('odrzuca ujemną ilość składnika', () => {
    expect(
      validateRecipeDraft({
        draft: draft({
          ingredients: [
            {
              id: 'i1',
              productId: 'p1',
              quantity: {amount: -5, unit: 'g'},
              optional: false,
            },
          ],
        }),
        existingRecipes: [],
      }),
    ).toContain('ingredient_amount_invalid');
  });

  it('wymaga opisu kroku', () => {
    expect(
      validateRecipeDraft({
        draft: draft({
          steps: [{id: 's1', order: 1, description: '', notes: [], equipmentIds: []}],
        }),
        existingRecipes: [],
      }),
    ).toContain('step_description_required');
  });

  it('pozwala wskazać tylko przepisy typu baza', () => {
    const complete = recipe({id: 'r1', name: 'Danie', kind: 'complete'});

    expect(
      validateRecipeDraft({
        draft: draft({baseRecipeIds: ['r1']}),
        existingRecipes: [complete],
      }),
    ).toContain('base_kind_invalid');
  });

  it('wykrywa cykl w kompozycji', () => {
    const base = recipe({id: 'base', name: 'Baza', baseRecipeIds: ['dish']});

    expect(
      validateRecipeDraft({
        draft: draft({baseRecipeIds: ['base']}),
        recipeId: 'dish',
        existingRecipes: [base],
      }),
    ).toContain('composition_cycle');
  });

  it('odrzuca zagnieżdżenie głębsze niż trzy poziomy', () => {
    const level3 = recipe({id: 'l3', name: 'L3'});
    const level2 = recipe({id: 'l2', name: 'L2', baseRecipeIds: ['l3']});
    const level1 = recipe({id: 'l1', name: 'L1', baseRecipeIds: ['l2']});

    expect(
      validateRecipeDraft({
        draft: draft({baseRecipeIds: ['l1']}),
        existingRecipes: [level1, level2, level3],
      }),
    ).toContain('composition_too_deep');
  });
});

describe('kroki przepisu', () => {
  const steps = [
    {id: 'a', order: 1, description: 'A', notes: [], equipmentIds: []},
    {id: 'b', order: 2, description: 'B', notes: [], equipmentIds: []},
    {id: 'c', order: 3, description: 'C', notes: [], equipmentIds: []},
  ];

  it('przenumerowuje od jedynki', () => {
    const shuffled = [
      {...steps[2]!, order: 9},
      {...steps[0]!, order: 4},
    ];

    expect(renumberSteps(shuffled).map(step => step.order)).toEqual([1, 2]);
  });

  it('usunięcie kroku zamyka lukę w numeracji', () => {
    const result = removeStep(steps, 'b');

    expect(result.map(step => step.id)).toEqual(['a', 'c']);
    expect(result.map(step => step.order)).toEqual([1, 2]);
  });

  it('przeniesienie kroku zmienia kolejność i numerację', () => {
    const result = moveStep(steps, 2, 0);

    expect(result.map(step => step.id)).toEqual(['c', 'a', 'b']);
    expect(result.map(step => step.order)).toEqual([1, 2, 3]);
  });

  it('przeniesienie poza zakres nie psuje listy', () => {
    expect(moveStep(steps, 0, 9).map(step => step.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});
