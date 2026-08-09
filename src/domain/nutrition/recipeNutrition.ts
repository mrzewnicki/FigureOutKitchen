import {ExpandedIngredient} from '../recipes/expand';
import {Id, NutritionFacts, Product, Recipe} from '../types';
import {scaleQuantity} from '../units/convert';
import {scaleFactor} from '../recipes/expand';
import {addFacts, scaleFacts} from './facts';
import {productNutrition} from './productNutrition';

/**
 * Wartości odżywcze przepisu i porcji (docs/04-domain-algorithms.md §3).
 * Składniki opcjonalne są domyślnie wyłączone — użytkownik może je włączyć
 * w kalkulatorze.
 */

export interface RecipeNutritionOptions {
  servings?: number;
  includeOptional?: boolean;
}

export interface MissingIngredientData {
  ingredientId: Id;
  productId?: Id;
  label?: string;
  /** `no_product` = składnik tekstowy, `no_data` = produkt bez wartości. */
  reason: 'no_product' | 'no_data';
}

export interface RecipeNutritionResult {
  perRecipe: NutritionFacts;
  perServing: NutritionFacts;
  servings: number;
  /** 0..1 — udział składników, dla których mieliśmy pełne dane. */
  coverage: number;
  countedIngredients: number;
  totalIngredients: number;
  missingData: MissingIngredientData[];
}

export function recipeNutrition(
  recipe: Recipe,
  ingredients: readonly ExpandedIngredient[],
  productById: (id: Id) => Product | undefined,
  options: RecipeNutritionOptions = {},
): RecipeNutritionResult {
  const servings = options.servings ?? recipe.defaultServings;
  const factor = scaleFactor(servings, recipe.defaultServings);

  const considered = ingredients.filter(
    ingredient => options.includeOptional === true || !ingredient.optional,
  );

  let total: NutritionFacts = {};
  let counted = 0;
  const missingData: MissingIngredientData[] = [];

  for (const ingredient of considered) {
    const product = ingredient.productId
      ? productById(ingredient.productId)
      : undefined;

    if (!product) {
      missingData.push({
        ingredientId: ingredient.id,
        productId: ingredient.productId,
        label: ingredient.freeText,
        reason: 'no_product',
      });
      continue;
    }

    const facts = productNutrition(
      product,
      scaleQuantity(ingredient.quantity, factor),
    );

    if (!facts) {
      missingData.push({
        ingredientId: ingredient.id,
        productId: product.id,
        label: product.name,
        reason: 'no_data',
      });
      continue;
    }

    total = addFacts(total, facts);
    counted += 1;
  }

  const totalIngredients = considered.length;

  return {
    perRecipe: total,
    perServing: servings > 0 ? scaleFacts(total, 1 / servings) : {},
    servings,
    coverage: totalIngredients === 0 ? 1 : counted / totalIngredients,
    countedIngredients: counted,
    totalIngredients,
    missingData,
  };
}
