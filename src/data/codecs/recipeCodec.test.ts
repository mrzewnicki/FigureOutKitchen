import {RecipeDraft} from '@/domain/types';

import {decodeRecipe, encodeRecipeDraft} from './recipeCodec';

const timestamp = {
  toDate: () => new Date('2026-08-08T10:00:00Z'),
};

function rawRecipe(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Naleśniki',
    nameNormalized: 'nalesniki',
    kind: 'complete',
    defaultServings: 4,
    createdAt: timestamp,
    updatedAt: timestamp,
    schemaVersion: 1,
    ...overrides,
  };
}

describe('decodeRecipe', () => {
  it('uzupełnia listy domyślne i zamienia znaczniki czasu na Date', () => {
    const result = decodeRecipe('r1', rawRecipe());

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.id).toBe('r1');
    expect(result.value.ingredients).toEqual([]);
    expect(result.value.steps).toEqual([]);
    expect(result.value.tags).toEqual([]);
    expect(result.value.isFavorite).toBe(false);
    expect(result.value.createdAt).toBeInstanceOf(Date);
  });

  it('czyta składniki i kroki', () => {
    const result = decodeRecipe(
      'r1',
      rawRecipe({
        ingredients: [
          {
            id: 'i1',
            productId: 'p1',
            quantity: {amount: 200, unit: 'g'},
            optional: false,
          },
        ],
        steps: [
          {
            id: 's1',
            order: 1,
            description: 'Wymieszaj',
            notes: [{kind: 'tip', text: 'Bez grudek'}],
            equipmentIds: ['bowl'],
          },
        ],
      }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.ingredients[0]?.productId).toBe('p1');
    expect(result.value.steps[0]?.notes[0]?.kind).toBe('tip');
  });

  it('czyta cache wartości odżywczych z datą wyliczenia', () => {
    const result = decodeRecipe(
      'r1',
      rawRecipe({
        nutritionCache: {
          perRecipe: {kcal: 800},
          perServing: {kcal: 200},
          coverage: 0.8,
          inputsHash: 'abc',
          computedAt: timestamp,
        },
      }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.nutritionCache?.computedAt).toBeInstanceOf(Date);
    expect(result.value.nutritionCache?.coverage).toBeCloseTo(0.8);
  });

  it('odrzuca dokument bez wymaganych pól', () => {
    expect(decodeRecipe('r1', {name: 'Bez porcji'}).ok).toBe(false);
    expect(decodeRecipe('r1', 'tekst').ok).toBe(false);
  });

  it('odrzuca liczbę porcji poniżej jednej', () => {
    expect(decodeRecipe('r1', rawRecipe({defaultServings: 0})).ok).toBe(false);
  });
});

describe('encodeRecipeDraft', () => {
  const draft: RecipeDraft = {
    name: '  Naleśniki  ',
    kind: 'complete',
    tags: [' obiad ', ''],
    photos: [],
    baseRecipeIds: [],
    ingredients: [],
    equipmentIds: [],
    steps: [],
    notes: [],
    defaultServings: 4,
    isFavorite: false,
    isAlwaysReady: false,
  };

  it('normalizuje nazwę i czyści tagi', () => {
    const encoded = encodeRecipeDraft(draft, {updatedAt: new Date()});

    expect(encoded.name).toBe('Naleśniki');
    expect(encoded.nameNormalized).toBe('nalesniki');
    expect(encoded.tags).toEqual(['obiad']);
  });

  it('nie zapisuje pól nieustawionych', () => {
    const encoded = encodeRecipeDraft(draft, {updatedAt: new Date()});

    expect(encoded).not.toHaveProperty('description');
    expect(encoded).not.toHaveProperty('prepTimeMinutes');
    expect(encoded).not.toHaveProperty('createdAt');
  });

  it('dopisuje createdAt tylko przy tworzeniu', () => {
    const created = new Date('2026-08-08T10:00:00Z');
    const encoded = encodeRecipeDraft(draft, {
      createdAt: created,
      updatedAt: created,
    });

    expect(encoded.createdAt).toBe(created);
  });
});
