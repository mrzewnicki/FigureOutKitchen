import {containsNutritionFields} from './noNutrition';
import {
  parseIngredientLabelOcrResponse,
} from './ingredientLabelOcrResponseSchema';

describe('parseIngredientLabelOcrResponse', () => {
  it('accepts nutrition fields intentionally (exception from validateNoNutrition)', () => {
    const payload = {
      name: 'Śmietana 18%',
      nutritionBasis: 'per_100g',
      nutrition: {
        kcal: 186,
        protein: 2.5,
        fat: 18,
        carbs: 3.5,
        salt: 0.1,
        sodium: 40,
        micro: {calcium: 80},
      },
      package: {amount: 200, unit: 'ml'},
      confidence: 'high',
    };

    // Dokumentacja wyjątku: containsNutritionFields = true, a schemat i tak OK.
    expect(containsNutritionFields(payload)).toBe(true);

    const parsed = parseIngredientLabelOcrResponse(payload);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.nutrition?.kcal).toBe(186);
      expect(parsed.value.confidence).toBe('high');
    }
  });

  it('requires confidence', () => {
    const parsed = parseIngredientLabelOcrResponse({name: 'Mleko'});
    expect(parsed.ok).toBe(false);
  });

  it('rejects unknown top-level keys', () => {
    const parsed = parseIngredientLabelOcrResponse({
      confidence: 'low',
      invented: true,
    });
    expect(parsed.ok).toBe(false);
  });

  it('accepts minimal confidence-only response', () => {
    const parsed = parseIngredientLabelOcrResponse({confidence: 'low'});
    expect(parsed.ok).toBe(true);
  });

  it('accepts optional barcodes from the label', () => {
    const parsed = parseIngredientLabelOcrResponse({
      confidence: 'medium',
      barcodes: ['5901234123457'],
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.barcodes).toEqual(['5901234123457']);
    }
  });
});
