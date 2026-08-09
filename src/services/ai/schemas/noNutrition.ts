import {err, ok, Result} from '@/domain/result';

/** Pola, których model nie może zwracać — AI nie liczy wartości odżywczych. */
const NUTRITION_KEYS = new Set([
  'kcal',
  'calories',
  'calorie',
  'protein',
  'fat',
  'carbs',
  'carbohydrates',
  'carbohydrate',
]);

export function containsNutritionFields(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some(containsNutritionFields);
  }

  if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      if (NUTRITION_KEYS.has(key.toLowerCase())) {
        return true;
      }
      if (containsNutritionFields(child)) {
        return true;
      }
    }
  }

  return false;
}

export function validateNoNutrition<T>(value: T): Result<T, string> {
  if (containsNutritionFields(value)) {
    return err('Response contains forbidden nutrition fields');
  }
  return ok(value);
}
