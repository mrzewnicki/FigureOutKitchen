import {Id, Product, Quantity, Recipe} from '../types';
import {scaleQuantity} from '../units/convert';
import {expandRecipe, scaleFactor} from './expand';

export interface RecipeProductDemand {
  productId: Id;
  quantity: Quantity;
  ingredientId: Id;
  label?: string;
  product?: Product;
}

/**
 * Zapotrzebowanie produktowe przepisu dla wybranej liczby porcji
 * (zużycie po sesji gotowania).
 */
export function recipeProductDemand(
  recipe: Recipe,
  servings: number,
  recipeById: (id: Id) => Recipe | undefined,
  productById: (id: Id) => Product | undefined,
): RecipeProductDemand[] {
  const expanded = expandRecipe(recipe, recipeById);
  if (!expanded.ok) {
    return [];
  }

  const factor = scaleFactor(servings, recipe.defaultServings);
  const demands: RecipeProductDemand[] = [];

  for (const ingredient of expanded.value.ingredients) {
    if (ingredient.optional || !ingredient.productId) {
      continue;
    }
    demands.push({
      productId: ingredient.productId,
      quantity: scaleQuantity(ingredient.quantity, factor),
      ingredientId: ingredient.id,
      label: ingredient.freeText,
      product: productById(ingredient.productId),
    });
  }

  return demands;
}
