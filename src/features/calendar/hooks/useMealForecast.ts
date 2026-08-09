import {useMemo} from 'react';

import {addDaysToIso, toIsoDate} from '@/domain/date/isoDate';
import {
  forecast,
  ForecastResult,
  MealCoverageStatus,
} from '@/domain/forecast/forecast';
import {stockByProduct} from '@/domain/inventory/stock';
import {Id, IsoDate} from '@/domain/types';
import {baseUnitOf} from '@/features/pantry/hooks/usePantryStock';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';

import {usePlannedMealsStore} from '../store/usePlannedMealsStore';

/**
 * Prognoza dla widocznego zakresu + 7 dni bufora (docs/06-features/05-calendar.md).
 * Liczona w `useMemo` na zmaterializowanym stanie store'ów.
 */
export function useMealForecast(range: {from: IsoDate; to: IsoDate}): {
  result: ForecastResult;
  statusOf: (mealId: Id) => MealCoverageStatus | undefined;
} {
  const meals = usePlannedMealsStore(state => state.meals);
  const items = useInventoryStore(state => state.items);
  const products = useProductsStore(state => state.products);
  const recipes = useRecipesStore(state => state.recipes);

  const bufferedTo = addDaysToIso(range.to, 7) ?? range.to;
  const today = toIsoDate(new Date());

  const result = useMemo(() => {
    const recipesById = new Map(recipes.map(recipe => [recipe.id, recipe]));
    const productsById = new Map(products.map(product => [product.id, product]));
    const stockList = stockByProduct(items, productId => {
      const product = productsById.get(productId);
      if (!product) {
        return undefined;
      }
      return {
        measurement: product.measurement,
        baseUnit: baseUnitOf(product.defaultUnit),
      };
    });

    return forecast({
      range: {from: range.from, to: bufferedTo},
      today,
      plannedMeals: meals,
      stock: stockList,
      context: {
        recipeById: id => recipesById.get(id),
        productById: id => productsById.get(id),
      },
    });
  }, [bufferedTo, items, meals, products, range.from, recipes, today]);

  return {
    result,
    statusOf: (mealId: Id) => result.perMeal.get(mealId),
  };
}
