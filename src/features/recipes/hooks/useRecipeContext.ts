import {useMemo} from 'react';

import {toIsoDate} from '@/domain/date/isoDate';
import {ProductStock, stockByProduct} from '@/domain/inventory/stock';
import type {MatchContext} from '@/domain/recipes/match';
import {Equipment, Id, IsoDate, Product, Recipe} from '@/domain/types';
import {useEquipmentStore} from '@/features/equipment/store/useEquipmentStore';
import {baseUnitOf} from '@/features/pantry/hooks/usePantryStock';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useRecipesStore} from '../store/useRecipesStore';

export interface RecipeContext extends MatchContext {
  recipes: Recipe[];
  products: Product[];
  equipment: Equipment[];
  today: IsoDate;
}

/**
 * Wspólne wejście dla algorytmów przepisów i zakupów: rozwinięcie kompozycji,
 * dopasowanie do spiżarni i wyliczanie braków biorą dane z tego samego miejsca,
 * żeby ekran szczegółu i lista zakupów nie liczyły na innych stanach.
 */
export function useRecipeContext(): RecipeContext {
  const recipes = useRecipesStore(state => state.recipes);
  const products = useProductsStore(state => state.products);
  const equipment = useEquipmentStore(state => state.equipment);
  const items = useInventoryStore(state => state.items);

  const today = useMemo(() => toIsoDate(new Date()), []);

  return useMemo(() => {
    const recipesById = new Map<Id, Recipe>(
      recipes.map(recipe => [recipe.id, recipe]),
    );
    const productsById = new Map<Id, Product>(
      products.map(product => [product.id, product]),
    );

    const stock = stockByProduct(items, productId => {
      const product = productsById.get(productId);
      if (!product) {
        return undefined;
      }
      return {
        measurement: product.measurement,
        baseUnit: baseUnitOf(product.defaultUnit),
      };
    });

    return {
      recipes,
      products,
      equipment,
      today,
      recipeById: (id: Id) => recipesById.get(id),
      productById: (id: Id) => productsById.get(id),
      stockOf: (productId: Id): ProductStock | undefined =>
        stock.get(productId),
    };
  }, [equipment, items, products, recipes, today]);
}
