import {
  ComparableProductFields,
  ProductFieldDiff,
  ProductFieldPath,
  ProductFieldValue,
} from '@/domain/products/productFieldDiff';
import {IngredientLabelOcrResponse} from '@/services/ai/schemas';
import {extractValidBarcodes} from '@/services/food/extractValidBarcodes';
import {NutritionFacts, Unit} from '@/domain/types';

/** Mapuje odpowiedź OCR na pola porównywalne z formularzem. */
export function ocrResponseToComparable(
  response: IngredientLabelOcrResponse,
): ComparableProductFields {
  const fields: ComparableProductFields = {};
  if (response.name) {
    fields.name = response.name;
  }
  if (response.brand) {
    fields.brand = response.brand;
  }
  if (response.ingredientsText) {
    fields.ingredientsText = response.ingredientsText;
  }
  if (response.allergens) {
    fields.allergens = response.allergens;
  }
  const barcodes = extractValidBarcodes(response.barcodes);
  if (barcodes.length > 0) {
    fields.barcodes = barcodes;
  }
  if (response.nutritionBasis) {
    fields.nutritionBasis = response.nutritionBasis;
  }
  if (response.nutrition) {
    fields.nutrition = response.nutrition as NutritionFacts;
  }
  if (response.package?.amount !== undefined) {
    fields.packageAmount = response.package.amount;
  }
  if (response.package?.unit !== undefined) {
    fields.packageUnit = response.package.unit as Unit;
  }
  return fields;
}

/**
 * Buduje patch formularza wyłącznie z pól, dla których użytkownik wybrał
 * wartość z OCR (`useScanned === true`).
 */
export function buildPatchFromSelections(
  diffs: ProductFieldDiff[],
  selections: Record<string, boolean>,
): Partial<ComparableProductFields> {
  const patch: Partial<ComparableProductFields> = {};
  let nutrition: NutritionFacts | undefined;
  let micro: Record<string, number> | undefined;

  for (const diff of diffs) {
    if (!selections[diff.field]) {
      continue;
    }
    applyFieldToPatch(patch, diff.field, diff.newValue, {
      getNutrition: () => {
        if (!nutrition) {
          nutrition = {};
        }
        return nutrition;
      },
      getMicro: () => {
        if (!micro) {
          micro = {};
        }
        return micro;
      },
    });
  }

  if (nutrition) {
    if (micro && Object.keys(micro).length > 0) {
      nutrition.micro = micro;
    }
    patch.nutrition = nutrition;
  }

  return patch;
}

function applyFieldToPatch(
  patch: Partial<ComparableProductFields>,
  field: ProductFieldPath,
  value: ProductFieldValue,
  bags: {
    getNutrition: () => NutritionFacts;
    getMicro: () => Record<string, number>;
  },
): void {
  if (field === 'name' && typeof value === 'string') {
    patch.name = value;
    return;
  }
  if (field === 'brand' && typeof value === 'string') {
    patch.brand = value;
    return;
  }
  if (field === 'ingredientsText' && typeof value === 'string') {
    patch.ingredientsText = value;
    return;
  }
  if (field === 'allergens' && Array.isArray(value)) {
    patch.allergens = value;
    return;
  }
  if (field === 'barcodes' && Array.isArray(value)) {
    patch.barcodes = value;
    return;
  }
  if (field === 'nutritionBasis' && typeof value === 'string') {
    patch.nutritionBasis = value as ComparableProductFields['nutritionBasis'];
    return;
  }
  if (field === 'packageAmount' && typeof value === 'number') {
    patch.packageAmount = value;
    return;
  }
  if (field === 'packageUnit' && typeof value === 'string') {
    patch.packageUnit = value as Unit;
    return;
  }
  if (field.startsWith('nutrition.micro.') && typeof value === 'number') {
    const key = field.slice('nutrition.micro.'.length);
    bags.getMicro()[key] = value;
    bags.getNutrition();
    return;
  }
  if (field.startsWith('nutrition.') && typeof value === 'number') {
    const key = field.slice('nutrition.'.length) as keyof NutritionFacts;
    if (key !== 'micro') {
      bags.getNutrition()[key] = value;
    }
  }
}

export function formatFieldValue(value: ProductFieldValue | undefined): string {
  if (value === undefined) {
    return '—';
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : '—';
  }
  return String(value);
}
