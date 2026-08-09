import {daysBetweenIso} from '../date/isoDate';
import {ProductStock} from '../inventory/stock';
import {
  CanonicalQuantity,
  Equipment,
  Id,
  IsoDate,
  Product,
  Recipe,
} from '../types';
import {QUANTITY_EPSILON} from '../units/constants';
import {convert, scaleQuantity, toCanonical} from '../units/convert';
import {ALMOST_MISSING_LIMIT, EXPIRY_URGENCY_DAYS} from './constants';
import {expandRecipe, scaleFactor} from './expand';

/**
 * Dopasowanie przepisów do stanu spiżarni wg docs/04-domain-algorithms.md §6.
 * Algorytm jest wbudowany i deterministyczny — AI nie bierze w nim udziału.
 */

export type MatchBucket = 'READY' | 'ALMOST' | 'NOT_AVAILABLE';

export interface MissingIngredient {
  ingredientId: Id;
  productId: Id;
  productName?: string;
  /** Brakująca ilość w jednostce bazowej produktu. */
  shortage: CanonicalQuantity;
}

export interface UnknownIngredient {
  ingredientId: Id;
  productId?: Id;
  label?: string;
  /** `no_product` = składnik tekstowy, `no_conversion` = brak danych produktu. */
  reason: 'no_product' | 'no_conversion' | 'unknown_product';
}

export interface RecipeMatch {
  recipe: Recipe;
  bucket: MatchBucket;
  missing: MissingIngredient[];
  unknown: UnknownIngredient[];
  missingEquipmentIds: Id[];
  /** Udział składników wymaganych, które są w spiżarni. */
  coverage: number;
  score: number;
  /** 0..1 — jak pilne jest zużycie produktów użytych w przepisie. */
  expiryUrgency: number;
  /** Przepisów z błędną kompozycją nie oceniamy — trzeba je naprawić. */
  compositionError?: 'cycle' | 'too_deep' | 'missing_base';
}

export interface MatchContext {
  recipeById: (id: Id) => Recipe | undefined;
  productById: (id: Id) => Product | undefined;
  stockOf: (productId: Id) => ProductStock | undefined;
  equipment: readonly Equipment[];
  today: IsoDate;
}

export interface MatchOptions {
  servings?: number;
  /** Domyślnie składniki opcjonalne nie decydują o wykonalności. */
  includeOptional?: boolean;
}

export function matchRecipes(
  recipes: readonly Recipe[],
  context: MatchContext,
  options: MatchOptions = {},
): RecipeMatch[] {
  return recipes
    .map(recipe => matchRecipe(recipe, context, options))
    .sort(compareMatches);
}

export function matchRecipe(
  recipe: Recipe,
  context: MatchContext,
  options: MatchOptions = {},
): RecipeMatch {
  const expanded = expandRecipe(recipe, context.recipeById);

  if (!expanded.ok) {
    return {
      recipe,
      bucket: 'NOT_AVAILABLE',
      missing: [],
      unknown: [],
      missingEquipmentIds: [],
      coverage: 0,
      score: Number.NEGATIVE_INFINITY,
      expiryUrgency: 0,
      compositionError: expanded.error.code,
    };
  }

  const factor = scaleFactor(
    options.servings ?? recipe.defaultServings,
    recipe.defaultServings,
  );

  const required = expanded.value.ingredients.filter(
    ingredient => options.includeOptional === true || !ingredient.optional,
  );

  const missing: MissingIngredient[] = [];
  const unknown: UnknownIngredient[] = [];
  let covered = 0;
  let expiryUrgency = 0;

  for (const ingredient of required) {
    if (!ingredient.productId) {
      unknown.push({
        ingredientId: ingredient.id,
        label: ingredient.freeText,
        reason: 'no_product',
      });
      continue;
    }

    const product = context.productById(ingredient.productId);
    if (!product) {
      unknown.push({
        ingredientId: ingredient.id,
        productId: ingredient.productId,
        reason: 'unknown_product',
      });
      continue;
    }

    const stock = context.stockOf(product.id);
    const stockUnit = stock?.canonical.unit;

    const need = toCanonical(
      scaleQuantity(ingredient.quantity, factor),
      product.measurement,
    );
    if (!need.ok) {
      unknown.push({
        ingredientId: ingredient.id,
        productId: product.id,
        label: product.name,
        reason: 'no_conversion',
      });
      continue;
    }

    const needInStockUnit =
      stockUnit && stockUnit !== need.value.unit
        ? convert(need.value, stockUnit, product.measurement)
        : {ok: true as const, value: need.value};

    if (!needInStockUnit.ok) {
      unknown.push({
        ingredientId: ingredient.id,
        productId: product.id,
        label: product.name,
        reason: 'no_conversion',
      });
      continue;
    }

    const have = stock?.canonical.amount ?? 0;
    const shortage = needInStockUnit.value.amount - have;

    if (shortage > QUANTITY_EPSILON) {
      missing.push({
        ingredientId: ingredient.id,
        productId: product.id,
        productName: product.name,
        shortage: {amount: shortage, unit: needInStockUnit.value.unit},
      });
      continue;
    }

    covered += 1;
    expiryUrgency = Math.max(
      expiryUrgency,
      urgencyOf(stock?.nearestExpiry, context.today),
    );
  }

  const availableEquipmentIds = new Set(
    context.equipment
      .filter(item => item.isAvailable)
      .map(item => item.id),
  );
  const missingEquipmentIds = expanded.value.equipmentIds.filter(
    id => !availableEquipmentIds.has(id),
  );

  const coverage = required.length === 0 ? 1 : covered / required.length;

  // Składniki nieustalone nie wykluczają kubełka `READY` — o czymś, czego nie
  // umiemy przeliczyć, nie wiemy też, że brakuje. UI pokazuje je jako
  // zastrzeżenie przy karcie, a ranking karze je punktowo.
  const bucket: MatchBucket =
    missing.length === 0 && missingEquipmentIds.length === 0
      ? 'READY'
      : missing.length >= 1 && missing.length <= ALMOST_MISSING_LIMIT
      ? 'ALMOST'
      : 'NOT_AVAILABLE';

  const score =
    100 * coverage +
    15 * (recipe.isFavorite ? 1 : 0) +
    20 * expiryUrgency -
    5 * missing.length -
    10 * (missingEquipmentIds.length > 0 ? 1 : 0) -
    3 * unknown.length;

  return {
    recipe,
    bucket,
    missing,
    unknown,
    missingEquipmentIds,
    coverage,
    score,
    expiryUrgency,
  };
}

const BUCKET_ORDER: Record<MatchBucket, number> = {
  READY: 0,
  ALMOST: 1,
  NOT_AVAILABLE: 2,
};

function compareMatches(left: RecipeMatch, right: RecipeMatch): number {
  const byBucket = BUCKET_ORDER[left.bucket] - BUCKET_ORDER[right.bucket];
  if (byBucket !== 0) {
    return byBucket;
  }
  if (right.score !== left.score) {
    return right.score - left.score;
  }
  return left.recipe.name.localeCompare(right.recipe.name, 'pl');
}

/**
 * Im bliżej terminu, tym wyżej przepis, który ten produkt zużywa. Produkt
 * przeterminowany traktujemy jak najpilniejszy — lepiej użyć go dziś niż nigdy,
 * a decyzję i tak podejmuje użytkownik przy karcie z ostrzeżeniem.
 */
function urgencyOf(expiry: IsoDate | undefined, today: IsoDate): number {
  if (!expiry) {
    return 0;
  }
  const days = daysBetweenIso(today, expiry);
  if (days === undefined) {
    return 0;
  }
  return clamp(1 - days / EXPIRY_URGENCY_DAYS, 0, 1);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
