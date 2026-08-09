import {expandRecipe} from '../recipes/expand';
import {
  Id,
  NutritionFacts,
  PlannedMeal,
  PlannedMealEntry,
  Product,
  Recipe,
} from '../types';
import {addFacts, hasAnyValue} from './facts';
import {productNutrition} from './productNutrition';
import {recipeNutrition, RecipeNutritionResult} from './recipeNutrition';

/**
 * Suma wartości odżywczych wpisów posiłku planowanego (docs/06-features/05-calendar.md).
 * Resztki (`fromLeftoverOfMealId`) liczą się do kcal/makro jak zwykłe wpisy.
 */

export interface MealNutritionResult {
  facts: NutritionFacts;
  coverage: number;
  countedEntries: number;
  totalEntries: number;
}

export function mealNutrition(
  meal: PlannedMeal,
  recipeById: (id: Id) => Recipe | undefined,
  productById: (id: Id) => Product | undefined,
): MealNutritionResult {
  let facts: NutritionFacts = {};
  let coverageSum = 0;
  let counted = 0;
  let total = 0;

  for (const entry of meal.entries) {
    total += 1;
    const contribution = entryNutrition(entry, recipeById, productById);
    if (!contribution) {
      continue;
    }
    facts = addFacts(facts, contribution.facts);
    coverageSum += contribution.coverage;
    counted += 1;
  }

  return {
    facts,
    coverage: total === 0 ? 1 : coverageSum / total,
    countedEntries: counted,
    totalEntries: total,
  };
}

export function dayNutrition(
  meals: readonly PlannedMeal[],
  recipeById: (id: Id) => Recipe | undefined,
  productById: (id: Id) => Product | undefined,
): MealNutritionResult {
  let facts: NutritionFacts = {};
  let coverageSum = 0;
  let counted = 0;
  let total = 0;

  for (const meal of meals) {
    if (meal.status === 'skipped') {
      continue;
    }
    const result = mealNutrition(meal, recipeById, productById);
    facts = addFacts(facts, result.facts);
    coverageSum += result.coverage * result.totalEntries;
    counted += result.countedEntries;
    total += result.totalEntries;
  }

  return {
    facts,
    coverage: total === 0 ? 1 : coverageSum / total,
    countedEntries: counted,
    totalEntries: total,
  };
}

function entryNutrition(
  entry: PlannedMealEntry,
  recipeById: (id: Id) => Recipe | undefined,
  productById: (id: Id) => Product | undefined,
): {facts: NutritionFacts; coverage: number} | undefined {
  if (entry.type === 'product') {
    if (!entry.quantity) {
      return undefined;
    }
    const product = productById(entry.refId);
    if (!product) {
      return undefined;
    }
    const facts = productNutrition(product, entry.quantity);
    if (!facts || !hasAnyValue(facts)) {
      return undefined;
    }
    return {facts, coverage: 1};
  }

  const recipe = recipeById(entry.refId);
  if (!recipe) {
    return undefined;
  }

  const expanded = expandRecipe(recipe, recipeById);
  if (!expanded.ok) {
    return undefined;
  }

  const nutrition: RecipeNutritionResult = recipeNutrition(
    recipe,
    expanded.value.ingredients,
    productById,
    {servings: entry.servings ?? recipe.defaultServings},
  );

  return {
    facts: nutrition.perRecipe,
    coverage: nutrition.coverage,
  };
}
