import {NutritionFacts, ProductDraft} from '@/domain/types';

/**
 * Mapowanie USDA FoodData Central → ProductDraft — docs/05.
 * nutrientNumber: 208 kcal, 203 protein, 204 fat, 205 carbs,
 * 291 fiber, 269 sugars, 606 saturated, 307 sodium (mg).
 */

const NUTRIENT = {
  kcal: '208',
  protein: '203',
  fat: '204',
  carbs: '205',
  fiber: '291',
  sugars: '269',
  saturatedFat: '606',
  sodium: '307',
} as const;

export interface MapUsdaResult {
  draft: ProductDraft;
  externalId: string;
}

export function mapUsdaFood(food: Record<string, unknown>): MapUsdaResult | undefined {
  const fdcId = String(food.fdcId ?? '');
  const englishName =
    (typeof food.description === 'string' && food.description.trim()) ||
    (typeof food.lowercaseDescription === 'string' &&
      food.lowercaseDescription.trim()) ||
    '';

  if (!fdcId || !englishName) {
    return undefined;
  }

  const nutrition = mapNutrients(food);
  const completeness = Object.values(nutrition).filter(
    value => value !== undefined,
  ).length;
  const confidence =
    completeness >= 6 ? 'high' : completeness >= 3 ? 'medium' : 'low';

  const draft: ProductDraft = {
    // Nazwę polską uzupełnia użytkownik; angielską trzymamy w aliases.
    name: englishName,
    aliases: [englishName],
    category: 'other',
    defaultUnit: 'g',
    measurement: {},
    nutrition: completeness > 0 ? nutrition : undefined,
    nutritionBasis: 'per_100g',
    barcodes: [],
    source: {
      provider: 'usda',
      externalId: fdcId,
      fetchedAt: new Date(),
      confidence,
    },
    tags: [],
    allergens: [],
    isArchived: false,
  };

  return {draft, externalId: fdcId};
}

function mapNutrients(food: Record<string, unknown>): NutritionFacts {
  const byNumber = new Map<string, number>();

  const list = Array.isArray(food.foodNutrients)
    ? food.foodNutrients
    : [];

  for (const entry of list) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const row = entry as Record<string, unknown>;
    const number =
      String(row.nutrientNumber ?? row.number ?? '') ||
      (row.nutrient && typeof row.nutrient === 'object'
        ? String((row.nutrient as Record<string, unknown>).number ?? '')
        : '');
    const amount = typeof row.amount === 'number' ? row.amount : undefined;
    const value = typeof row.value === 'number' ? row.value : amount;
    if (number && value !== undefined && Number.isFinite(value)) {
      byNumber.set(number, value);
    }
  }

  return {
    kcal: byNumber.get(NUTRIENT.kcal),
    protein: byNumber.get(NUTRIENT.protein),
    fat: byNumber.get(NUTRIENT.fat),
    carbs: byNumber.get(NUTRIENT.carbs),
    fiber: byNumber.get(NUTRIENT.fiber),
    sugars: byNumber.get(NUTRIENT.sugars),
    saturatedFat: byNumber.get(NUTRIENT.saturatedFat),
    sodium: byNumber.get(NUTRIENT.sodium),
  };
}
