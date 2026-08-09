import {normalize} from '../search/normalize';
import {Id, Recipe, RecipeDraft} from '../types';
import {MAX_RECIPE_DEPTH} from './constants';
import {compositionDepth, detectCycle} from './expand';

/**
 * Walidacja przed zapisem wg docs/06-features/03-recipes.md. Zwracamy listę
 * kodów, a nie pierwszy napotkany błąd — formularz pokazuje wszystkie problemy
 * naraz, zamiast odsyłać użytkownika do kolejnych prób.
 */

export type RecipeValidationCode =
  | 'name_required'
  | 'name_duplicate'
  | 'servings_too_low'
  | 'ingredient_amount_invalid'
  | 'step_description_required'
  | 'composition_cycle'
  | 'composition_too_deep'
  | 'base_kind_invalid';

export interface RecipeValidationInput {
  draft: RecipeDraft;
  /** `undefined` przy tworzeniu nowego przepisu. */
  recipeId?: Id;
  existingRecipes: readonly Recipe[];
}

export function validateRecipeDraft(
  input: RecipeValidationInput,
): RecipeValidationCode[] {
  const codes: RecipeValidationCode[] = [];
  const {draft} = input;

  if (draft.name.trim().length === 0) {
    codes.push('name_required');
  } else {
    const normalized = normalize(draft.name);
    const duplicate = input.existingRecipes.some(
      candidate =>
        candidate.id !== input.recipeId &&
        candidate.nameNormalized === normalized,
    );
    if (duplicate) {
      codes.push('name_duplicate');
    }
  }

  if (!Number.isFinite(draft.defaultServings) || draft.defaultServings < 1) {
    codes.push('servings_too_low');
  }

  if (
    draft.ingredients.some(
      ingredient =>
        !Number.isFinite(ingredient.quantity.amount) ||
        ingredient.quantity.amount < 0,
    )
  ) {
    codes.push('ingredient_amount_invalid');
  }

  if (draft.steps.some(step => step.description.trim().length === 0)) {
    codes.push('step_description_required');
  }

  const recipeById = (id: Id) =>
    input.existingRecipes.find(candidate => candidate.id === id);

  if (draft.baseRecipeIds.length > 0) {
    if (
      draft.baseRecipeIds.some(
        baseId => recipeById(baseId)?.kind !== 'base',
      )
    ) {
      codes.push('base_kind_invalid');
    }

    if (
      input.recipeId &&
      detectCycle(input.recipeId, draft.baseRecipeIds, recipeById)
    ) {
      codes.push('composition_cycle');
    }

    // Przepis edytowany zajmuje pierwszy poziom, więc drzewo baz może mieć
    // najwyżej `MAX_RECIPE_DEPTH - 1` poziomów.
    if (
      compositionDepth(draft.baseRecipeIds, recipeById) >
      MAX_RECIPE_DEPTH - 1
    ) {
      codes.push('composition_too_deep');
    }
  }

  return codes;
}
