import {Id} from '../types';

export type ProductUsageKind =
  | 'inventory'
  | 'recipes'
  | 'shopping'
  | 'calendar';

export interface ProductUsageInput {
  productId: Id;
  inventoryItems: readonly {productId: Id}[];
  recipes: readonly {
    ingredients: readonly {productId?: Id}[];
  }[];
  shoppingLists: readonly {
    items: readonly {productId?: Id}[];
  }[];
  plannedMeals: readonly {
    entries: readonly {type: string; refId: Id}[];
  }[];
}

/**
 * Gdzie produkt jest jeszcze podpięty — usunięcie z katalogu jest wtedy
 * zablokowane (docs/06-features/01-inventory.md).
 */
export function findProductUsageKinds(
  input: ProductUsageInput,
): ProductUsageKind[] {
  const {productId} = input;
  const kinds: ProductUsageKind[] = [];

  if (input.inventoryItems.some(item => item.productId === productId)) {
    kinds.push('inventory');
  }

  if (
    input.recipes.some(recipe =>
      recipe.ingredients.some(
        ingredient => ingredient.productId === productId,
      ),
    )
  ) {
    kinds.push('recipes');
  }

  if (
    input.shoppingLists.some(list =>
      list.items.some(item => item.productId === productId),
    )
  ) {
    kinds.push('shopping');
  }

  if (
    input.plannedMeals.some(meal =>
      meal.entries.some(
        entry => entry.type === 'product' && entry.refId === productId,
      ),
    )
  ) {
    kinds.push('calendar');
  }

  return kinds;
}

export function canDeleteProduct(input: ProductUsageInput): boolean {
  return findProductUsageKinds(input).length === 0;
}
