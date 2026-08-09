import {useEffect, useMemo} from 'react';

import {macroBalance, BalanceResult} from '@/domain/nutrition/balance';
import {nutritionInputsHash} from '@/domain/nutrition/inputsHash';
import {
  recipeNutrition,
  RecipeNutritionResult,
} from '@/domain/nutrition/recipeNutrition';
import type {ExpandedIngredient} from '@/domain/recipes/expand';
import {Id, Product, Recipe} from '@/domain/types';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';

import {useRecipesStore} from '../store/useRecipesStore';

export interface RecipeNutritionView {
  nutrition: RecipeNutritionResult;
  balance: BalanceResult;
  inputsHash: string;
}

/**
 * Kalkulacje przepisu wraz z bilansem makro i zapisem cache'u. Cache dotyczy
 * domyślnej liczby porcji — tylko dla niej wynik jest tym samym, co pokazujemy
 * na liście przepisów; przy przeliczaniu „na ile porcji" liczymy w locie.
 */
export function useRecipeNutrition(input: {
  recipe: Recipe;
  ingredients: readonly ExpandedIngredient[];
  productById: (id: Id) => Product | undefined;
  servings: number;
  includeOptional?: boolean;
}): RecipeNutritionView {
  const {recipe, ingredients, productById, servings} = input;
  const includeOptional = input.includeOptional ?? false;

  const rules = useSettingsStore(state => state.settings.balanceRules);
  const setNutritionCache = useRecipesStore(state => state.setNutritionCache);

  const view = useMemo<RecipeNutritionView>(() => {
    const nutrition = recipeNutrition(recipe, ingredients, productById, {
      servings,
      includeOptional,
    });

    return {
      nutrition,
      balance: macroBalance(nutrition.perServing, rules),
      inputsHash: nutritionInputsHash({
        ingredients,
        servings,
        includeOptional,
        productById,
      }),
    };
  }, [includeOptional, ingredients, productById, recipe, rules, servings]);

  const isDefaultServings = servings === recipe.defaultServings;
  const cachedHash = recipe.nutritionCache?.inputsHash;

  useEffect(() => {
    if (
      recipe.id.length === 0 ||
      !isDefaultServings ||
      includeOptional ||
      cachedHash === view.inputsHash
    ) {
      return;
    }

    void setNutritionCache(recipe.id, {
      perRecipe: view.nutrition.perRecipe,
      perServing: view.nutrition.perServing,
      coverage: view.nutrition.coverage,
      inputsHash: view.inputsHash,
      computedAt: new Date(),
    });
  }, [
    cachedHash,
    includeOptional,
    isDefaultServings,
    recipe.id,
    setNutritionCache,
    view,
  ]);

  return view;
}
