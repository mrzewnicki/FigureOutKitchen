import {expandRecipe, scaleFactor} from '../recipes/expand';
import {
  Id,
  PlannedMeal,
  PlannedMealEntry,
  Product,
  Quantity,
  Recipe,
} from '../types';
import {scaleQuantity} from '../units/convert';

/**
 * Zapotrzebowanie produktowe posiłku — do zużycia przy `cooked` i do prognozy.
 * Wpisy z `fromLeftoverOfMealId` nie generują popytu (docs/06-features/05-calendar.md).
 */

export interface MealProductDemand {
  productId: Id;
  quantity: Quantity;
  product?: Product;
}

export interface MealDemandResult {
  demands: MealProductDemand[];
  unresolved: {entryId: Id; reason: 'no_product' | 'broken_recipe'}[];
}

export function mealProductDemand(
  meal: PlannedMeal,
  recipeById: (id: Id) => Recipe | undefined,
  productById: (id: Id) => Product | undefined,
): MealDemandResult {
  const demands: MealProductDemand[] = [];
  const unresolved: MealDemandResult['unresolved'] = [];

  for (const entry of meal.entries) {
    if (entry.fromLeftoverOfMealId) {
      continue;
    }

    if (entry.type === 'product') {
      if (!entry.quantity) {
        unresolved.push({entryId: entry.id, reason: 'no_product'});
        continue;
      }
      demands.push({
        productId: entry.refId,
        quantity: entry.quantity,
        product: productById(entry.refId),
      });
      continue;
    }

    const recipe = recipeById(entry.refId);
    if (!recipe) {
      unresolved.push({entryId: entry.id, reason: 'broken_recipe'});
      continue;
    }

    const expanded = expandRecipe(recipe, recipeById);
    if (!expanded.ok) {
      unresolved.push({entryId: entry.id, reason: 'broken_recipe'});
      continue;
    }

    const factor = scaleFactor(
      entry.servings ?? recipe.defaultServings,
      recipe.defaultServings,
    );

    for (const ingredient of expanded.value.ingredients) {
      if (ingredient.optional || !ingredient.productId) {
        continue;
      }
      demands.push({
        productId: ingredient.productId,
        quantity: scaleQuantity(ingredient.quantity, factor),
        product: productById(ingredient.productId),
      });
    }
  }

  return {demands: mergeDemands(demands), unresolved};
}

function mergeDemands(
  demands: readonly MealProductDemand[],
): MealProductDemand[] {
  const byProduct = new Map<string, MealProductDemand>();
  for (const demand of demands) {
    const key = `${demand.productId}:${demand.quantity.unit}`;
    const existing = byProduct.get(key);
    if (!existing) {
      byProduct.set(key, {...demand});
      continue;
    }
    existing.quantity = {
      amount: existing.quantity.amount + demand.quantity.amount,
      unit: existing.quantity.unit,
    };
  }
  return [...byProduct.values()];
}

export function entryIsLeftover(entry: PlannedMealEntry): boolean {
  return entry.fromLeftoverOfMealId !== undefined;
}
