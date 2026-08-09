import {
  applyAiIngredientChanges,
  isKcalGoalMet,
  parseKcalGoal,
} from './applyAiModification';

describe('applyAiIngredientChanges', () => {
  it('replaces and reduces without inventing nutrition', () => {
    const result = applyAiIngredientChanges(
      [
        {name: 'śmietana 18%', amount: 200, unit: 'ml'},
        {name: 'masło', amount: 50, unit: 'g'},
      ],
      [
        {
          name: 'śmietana 18%',
          action: 'replace',
          with: 'jogurt naturalny',
          amount: 200,
          unit: 'ml',
        },
        {name: 'masło', action: 'reduce', amount: 10, unit: 'g'},
      ],
    );

    expect(result).toEqual([
      {name: 'jogurt naturalny', amount: 200, unit: 'ml', productId: undefined},
      {name: 'masło', amount: 10, unit: 'g'},
    ]);
  });
});

describe('kcal goal verification', () => {
  it('parses goal and compares with domain-computed kcal', () => {
    expect(parseKcalGoal('mniej niż 500 kcal na porcję')).toBe(500);
    expect(isKcalGoalMet(500, 420)).toBe(true);
    expect(isKcalGoalMet(500, 610)).toBe(false);
  });
});
