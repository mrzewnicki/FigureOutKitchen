import {useCallback} from 'react';
import {useTranslation} from 'react-i18next';

import {PlannedMeal, PlannedMealEntry} from '@/domain/types';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {formatQuantity} from '@/features/shared/format/quantity';
import {UNIT_LABEL_KEY} from '@/features/shared/i18n/labels';

export function useMealEntrySummary() {
  const {t} = useTranslation();
  const recipeById = useRecipesStore(state => state.recipeById);
  const products = useProductsStore(state => state.products);

  const entryLabel = useCallback(
    (entry: PlannedMealEntry): string => {
      if (entry.type === 'recipe') {
        const recipe = recipeById(entry.refId);
        const name = recipe?.name ?? t('calendar.meal.missingRecipe');
        const servings = entry.servings ?? recipe?.defaultServings;
        return servings
          ? t('calendar.meal.recipeEntry', {name, count: servings})
          : name;
      }

      const product = products.find(candidate => candidate.id === entry.refId);
      const name = product?.name ?? t('calendar.meal.missingProduct');
      if (!entry.quantity) {
        return name;
      }
      return `${name} · ${formatQuantity(
        entry.quantity,
        t(UNIT_LABEL_KEY[entry.quantity.unit]),
      )}`;
    },
    [products, recipeById, t],
  );

  const mealSummary = useCallback(
    (meal: PlannedMeal): string =>
      meal.entries.map(entryLabel).filter(Boolean).join(' · '),
    [entryLabel],
  );

  return {entryLabel, mealSummary};
}
