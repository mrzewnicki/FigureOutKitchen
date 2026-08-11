import {
  NutritionFacts,
  ProductCategory,
  ProductDraft,
  ProductMeasurement,
  Unit,
} from '@/domain/types';

/**
 * Mapowanie OFF → ProductDraft — docs/05-data-sources.md.
 * Sodium w OFF jest w gramach na 100 g; u nas w mg.
 */

export interface MapOffResult {
  draft: ProductDraft;
  externalId: string;
}

/** Klucze OFF `_100g` → `nutrition.micro` (bez sufiksu). Jednostki jak w OFF. */
const MICRO_OFF_KEYS = [
  'calcium',
  'iron',
  'magnesium',
  'potassium',
  'zinc',
  'phosphorus',
  'vitamin-a',
  'vitamin-c',
  'vitamin-d',
  'vitamin-e',
  'vitamin-b1',
  'vitamin-b2',
  'vitamin-b6',
  'vitamin-b9',
  'vitamin-b12',
] as const;

export function mapOpenFoodFactsProduct(
  barcode: string,
  product: Record<string, unknown>,
): MapOffResult | undefined {
  const brand = firstString(product.brands)?.split(',')[0]?.trim();
  const picked = pickName(product);
  // Brak nazwy w OFF jest częsty — nie blokujemy skanu błędem parse;
  // używamy marki / skrótu / kodu i prosimy o weryfikację (confidence low).
  const name = picked ?? brand ?? firstString(product.abbreviated_product_name) ?? barcode;
  if (!name) {
    return undefined;
  }
  const nameFromFallback = !picked;

  const nutriments = asRecord(product.nutriments) ?? {};
  const nutrition = mapNutriments(nutriments);
  const completeness = countDefined(nutrition);
  const confidence = nameFromFallback
    ? 'low'
    : completeness >= 6
      ? 'high'
      : completeness >= 3
        ? 'medium'
        : 'low';
  const packageInfo = mapPackage(product);
  const isLiquid =
    packageInfo?.unit === 'ml' ||
    packageInfo?.unit === 'l' ||
    /ml|l\b|litre|liter/i.test(firstString(product.quantity) ?? '') ||
    firstString(product.product_quantity_unit)?.toLowerCase() === 'ml';

  const measurement: ProductMeasurement = packageInfo
    ? {package: packageInfo}
    : {};

  const draft: ProductDraft = {
    name,
    aliases: [],
    brand: brand || undefined,
    category: guessCategory(product),
    defaultUnit: isLiquid ? 'ml' : 'g',
    measurement,
    nutrition: completeness > 0 || nutrition.micro ? nutrition : undefined,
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
    allergens: mapAllergens(product),
    ingredientsText: pickIngredients(product),
    isArchived: false,
  };

  return {draft, externalId: barcode};
}

function mapNutriments(nutriments: Record<string, unknown>): NutritionFacts {
  const sodiumG = numberOf(nutriments['sodium_100g']);
  const micro = mapMicro(nutriments);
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
    micro: Object.keys(micro).length > 0 ? micro : undefined,
  };
}

function mapMicro(nutriments: Record<string, unknown>): Record<string, number> {
  const micro: Record<string, number> = {};
  for (const key of MICRO_OFF_KEYS) {
    const value = numberOf(nutriments[`${key}_100g`]);
    if (value !== undefined) {
      micro[key] = value;
    }
  }
  return micro;
}

function mapAllergens(product: Record<string, unknown>): string[] {
  const tags = Array.isArray(product.allergens_tags)
    ? product.allergens_tags.map(String)
    : [];
  const cleaned = tags
    .map(tag => tag.replace(/^[a-z]{2}:/i, '').trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set(cleaned));
}

function pickIngredients(product: Record<string, unknown>): string | undefined {
  return (
    firstString(product.ingredients_text_pl) ??
    firstString(product.ingredients_text)
  );
}

export function mapPackage(
  product: Record<string, unknown>,
): {amount: number; unit: Unit} | undefined {
  const fromFields = packageFromQuantityFields(product);
  if (fromFields) {
    return fromFields;
  }
  return parseQuantityString(firstString(product.quantity));
}

function packageFromQuantityFields(
  product: Record<string, unknown>,
): {amount: number; unit: Unit} | undefined {
  const amount = numberOf(product.product_quantity);
  const unitRaw = firstString(product.product_quantity_unit)?.toLowerCase();
  if (amount === undefined || amount <= 0 || !unitRaw) {
    return undefined;
  }
  const unit = normalizeUnit(unitRaw);
  return unit ? {amount, unit} : undefined;
}

function parseQuantityString(
  raw: string | undefined,
): {amount: number; unit: Unit} | undefined {
  if (!raw) {
    return undefined;
  }
  const match = raw
    .trim()
    .replace(',', '.')
    .match(/^(\d+(?:\.\d+)?)\s*(mg|g|kg|ml|l|cl|piece|pcs|szt)\b/i);
  if (!match) {
    return undefined;
  }
  const amount = Number(match[1]);
  const unitToken = (match[2] ?? '').toLowerCase();
  if (!Number.isFinite(amount) || amount <= 0) {
    return undefined;
  }
  if (unitToken === 'cl') {
    return {amount: amount * 10, unit: 'ml'};
  }
  const unit = normalizeUnit(unitToken);
  if (!unit) {
    return undefined;
  }
  return {amount, unit};
}

function normalizeUnit(raw: string): Unit | undefined {
  const value = raw.trim().toLowerCase();
  switch (value) {
    case 'mg':
      return 'mg';
    case 'g':
    case 'gr':
    case 'gram':
    case 'grams':
      return 'g';
    case 'kg':
      return 'kg';
    case 'ml':
      return 'ml';
    case 'l':
    case 'lt':
    case 'liter':
    case 'litre':
    case 'liters':
    case 'litres':
      return 'l';
    case 'piece':
    case 'pcs':
    case 'szt':
    case 'szt.':
      return 'piece';
    default:
      return undefined;
  }
}

function pickName(product: Record<string, unknown>): string | undefined {
  return (
    firstString(product.product_name_pl) ??
    firstString(product.product_name) ??
    firstString(product.generic_name_pl) ??
    firstString(product.generic_name) ??
    firstString(product.abbreviated_product_name)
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
  // Nazwa jako zapas — OFF często ma tylko szeroki tag rodzica.
  const name = (pickName(product) ?? '').toLowerCase();
  const haystack = `${tags} ${name}`;

  // Przyprawy przed warzywami (papryka mielona) i napojami.
  if (
    /spice|seasoning|herb|przypraw|zio[łl]|papryk|paprika|pieprz|curry|cynamon|oregano|bazyl|tymian|kminek|kurkum|chili|en:salts|en:peppers|en:dried-herbs/.test(
      haystack,
    )
  ) {
    return 'spices_herbs';
  }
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
  // Nie łapać rodzica OFF `plant-based-foods-and-beverages` (zawiera „beverages”).
  // Bez lookbehind — Hermes/emulator bywa kapryśny na `(?<!…)`.
  const tagsWithoutPlantParent = tags.replace(
    /plant-based-foods-and-beverages/g,
    ' ',
  );
  if (
    /(?:^|[\s,])en:beverages(?:[\s,]|$)|en:plant-based-beverages|en:waters\b|en:juices\b|en:sodas\b|en:hot-beverages\b|\bdrinks?\b|\bnapoj|\bnapój/.test(
      tagsWithoutPlantParent,
    )
  ) {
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
    const parsed = Number(value.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function countDefined(facts: NutritionFacts): number {
  return Object.entries(facts)
    .filter(([key, value]) => key !== 'micro' && value !== undefined)
    .length;
}
