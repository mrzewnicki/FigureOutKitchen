import {containsNutritionFields, validateNoNutrition} from './noNutrition';
import {parseSubstituteResponse} from './substituteResponseSchema';

describe('validateNoNutrition', () => {
  it('accepts payloads without nutrition fields', () => {
    const payload = {
      substitutes: [
        {
          name: 'jogurt grecki',
          ratio: '1:1',
          reason: 'podobna konsystencja',
          availableInPantry: true,
        },
      ],
    };

    expect(validateNoNutrition(payload).ok).toBe(true);
    expect(parseSubstituteResponse(payload).ok).toBe(true);
  });

  it('rejects top-level nutrition fields', () => {
    expect(containsNutritionFields({kcal: 100, substitutes: []})).toBe(true);
    expect(validateNoNutrition({calories: 12}).ok).toBe(false);
  });

  it('rejects nested nutrition fields in items', () => {
    const payload = {
      substitutes: [
        {
          name: 'jogurt',
          ratio: '1:1',
          reason: 'ok',
          availableInPantry: false,
          protein: 10,
        },
      ],
    };

    expect(parseSubstituteResponse(payload).ok).toBe(false);
  });
});
