import {sha256} from 'js-sha256';

import {ExpandedIngredient} from '../recipes/expand';
import {Id, Product} from '../types';

/**
 * Odcisk danych wejściowych kalkulacji. Cache w `Recipe.nutritionCache` jest
 * ważny tylko dla dokładnie tych samych składników i tych samych wartości
 * odżywczych produktów — zmiana etykiety produktu musi unieważnić wynik
 * (docs/06-features/03-recipes.md).
 */
export function nutritionInputsHash(input: {
  ingredients: readonly ExpandedIngredient[];
  servings: number;
  includeOptional: boolean;
  productById: (id: Id) => Product | undefined;
}): string {
  const parts = input.ingredients
    .filter(
      ingredient => input.includeOptional || !ingredient.optional,
    )
    .map(ingredient => {
      const product = ingredient.productId
        ? input.productById(ingredient.productId)
        : undefined;

      return [
        ingredient.id,
        ingredient.productId ?? '',
        ingredient.quantity.amount,
        ingredient.quantity.unit,
        product ? product.updatedAt.getTime() : '',
      ].join('|');
    })
    .sort();

  return sha256(
    [`servings:${input.servings}`, `optional:${input.includeOptional}`, ...parts].join(
      '\n',
    ),
  );
}
