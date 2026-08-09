import {ProductDraft, ProductCategory, NutritionFacts} from '@/domain/types';

/**
 * Mapowanie OFF → ProductDraft — docs/05-data-sources.md.
 * Sodium w OFF jest w gramach na 100 g; u nas w mg.
 */

export interface MapOffResult {
  draft: ProductDraft;
  externalId: string;
}

export function mapOpenFoodFactsProduct(
  barcode: string,
  product: Record<string, unknown>,
): MapOffResult | undefined {
  const name = pickName(product);
  if (!name) {
    return undefined;
  }

  const nutriments = asRecord(product.nutriments) ?? {};
  const nutrition = mapNutriments(nutriments);
  const completeness = countDefined(nutrition);
  const confidence =
    completeness >= 6 ? 'high' : completeness >= 3 ? 'medium' : 'low';

  const brand = firstString(product.brands)?.split(',')[0]?.trim();
  const quantityHint = firstString(product.quantity);
  const isLiquid =
    /ml|l\b|litre|liter/i.test(quantityHint ?? '') ||
    firstString(product.product_quantity_unit)?.toLowerCase() === 'ml';

  const draft: ProductDraft = {
    name,
    aliases: [],
    brand: brand || undefined,
    category: guessCategory(product),
    defaultUnit: isLiquid ? 'ml' : 'g',
    measurement: {},
    nutrition: completeness > 0 ? nutrition : undefined,
    nutritionBasis: isLiquid ? 'per_100ml' : 'per_100g',
    barcodes: [barcode],
    source: {
      provider: 'off',
      externalId: barcode,
      fetchedAt: new Date(),
      license: 'ODbL',
      confidence,
    },
    tags: [],
    isArchived: false,
  };

  return {draft, externalId: barcode};
}

function mapNutriments(nutriments: Record<string, unknown>): NutritionFacts {
  const sodiumG = numberOf(nutriments['sodium_100g']);
  return {
    kcal: numberOf(nutriments['energy-kcal_100g']),
    protein: numberOf(nutriments.proteins_100g),
    fat: numberOf(nutriments.fat_100g),
    saturatedFat: numberOf(nutriments['saturated-fat_100g']),
    carbs: numberOf(nutriments.carbohydrates_100g),
    sugars: numberOf(nutriments.sugars_100g),
    fiber: numberOf(nutriments.fiber_100g),
    salt: numberOf(nutriments.salt_100g),
    sodium: sodiumG === undefined ? undefined : sodiumG * 1000,
  };
}

function pickName(product: Record<string, unknown>): string | undefined {
  return (
    firstString(product.product_name_pl) ??
    firstString(product.product_name) ??
    firstString(product.generic_name_pl) ??
    firstString(product.generic_name)
  );
}

function guessCategory(product: Record<string, unknown>): ProductCategory {
  const tags = [
    ...(Array.isArray(product.categories_tags)
      ? product.categories_tags.map(String)
      : []),
    firstString(product.categories) ?? '',
  ]
    .join(' ')
    .toLowerCase();

  if (/milk|dairy|cheese|yogurt|nabial/.test(tags)) {
    return 'dairy';
  }
  if (/bread|bakery|pieczywo/.test(tags)) {
    return 'bakery';
  }
  if (/vegetable|warzyw/.test(tags)) {
    return 'vegetables';
  }
  if (/fruit|owoc/.test(tags)) {
    return 'fruits';
  }
  if (/meat|mieso|beef|chicken|pork/.test(tags)) {
    return 'meat';
  }
  if (/fish|ryb|seafood/.test(tags)) {
    return 'fish';
  }
  if (/beverage|drink|napoj|water|juice/.test(tags)) {
    return 'beverages';
  }
  if (/snack|sweet|chocolate|ciast|cukier/.test(tags)) {
    return 'sweets_snacks';
  }
  if (/pasta|rice|cereal|grain|makaron/.test(tags)) {
    return 'grains_pasta';
  }
  return 'other';
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : undefined;
}

function firstString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function numberOf(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function countDefined(facts: NutritionFacts): number {
  return Object.values(facts).filter(value => value !== undefined).length;
}
