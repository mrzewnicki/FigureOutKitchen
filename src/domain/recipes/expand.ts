import {err, ok, Result} from '../result';
import {
  Id,
  Recipe,
  RecipeIngredient,
  RecipeNote,
  RecipeStep,
} from '../types';
import {MAX_RECIPE_DEPTH} from './constants';

/**
 * Rozwinięcie kompozycji przepisów wg docs/06-features/03-recipes.md:
 * składniki, sprzęt i kroki przepisów bazowych trafiają przed własne, a kroki
 * dostają ciągłą numerację i etykietę pochodzenia, żeby widok mógł pokazać,
 * co pochodzi z bazy.
 */

export interface ExpandedStep extends RecipeStep {
  /** Przepis, z którego krok pochodzi — `undefined` dla kroków własnych. */
  fromRecipeId?: Id;
  fromRecipeName?: string;
}

export interface ExpandedIngredient extends RecipeIngredient {
  fromRecipeId?: Id;
  fromRecipeName?: string;
}

export interface ExpandedRecipe {
  recipe: Recipe;
  ingredients: ExpandedIngredient[];
  equipmentIds: Id[];
  steps: ExpandedStep[];
  notes: RecipeNote[];
  /** Przepisy bazowe w kolejności rozwinięcia, bez duplikatów. */
  baseRecipes: Recipe[];
}

export type ExpandErrorCode = 'cycle' | 'too_deep' | 'missing_base';

export interface ExpandError {
  code: ExpandErrorCode;
  recipeId: Id;
}

export type ExpandResult = Result<ExpandedRecipe, ExpandError>;

export function expandRecipe(
  recipe: Recipe,
  recipeById: (id: Id) => Recipe | undefined,
): ExpandResult {
  const ingredients: ExpandedIngredient[] = [];
  const equipmentIds: Id[] = [];
  const steps: ExpandedStep[] = [];
  const notes: RecipeNote[] = [];
  const baseRecipes: Recipe[] = [];
  const visitedBases = new Set<Id>();

  const walk = (
    current: Recipe,
    depth: number,
    path: readonly Id[],
    origin: Recipe | undefined,
  ): ExpandError | undefined => {
    if (path.includes(current.id)) {
      return {code: 'cycle', recipeId: current.id};
    }
    if (depth > MAX_RECIPE_DEPTH) {
      return {code: 'too_deep', recipeId: current.id};
    }

    const nextPath = [...path, current.id];

    for (const baseId of current.baseRecipeIds) {
      const base = recipeById(baseId);
      if (!base) {
        return {code: 'missing_base', recipeId: baseId};
      }
      if (visitedBases.has(baseId)) {
        // Ta sama baza użyta dwa razy w jednym drzewie liczy się raz — inaczej
        // składniki bazy zostałyby policzone podwójnie.
        continue;
      }
      visitedBases.add(baseId);

      const failure = walk(base, depth + 1, nextPath, base);
      if (failure) {
        return failure;
      }
      baseRecipes.push(base);
    }

    for (const ingredient of current.ingredients) {
      ingredients.push(
        origin
          ? {...ingredient, fromRecipeId: origin.id, fromRecipeName: origin.name}
          : {...ingredient},
      );
    }

    for (const equipmentId of current.equipmentIds) {
      if (!equipmentIds.includes(equipmentId)) {
        equipmentIds.push(equipmentId);
      }
    }

    for (const step of current.steps) {
      steps.push(
        origin
          ? {...step, fromRecipeId: origin.id, fromRecipeName: origin.name}
          : {...step},
      );
    }

    notes.push(...current.notes);

    return undefined;
  };

  const failure = walk(recipe, 1, [], undefined);
  if (failure) {
    return err(failure);
  }

  return ok({
    recipe,
    ingredients,
    equipmentIds,
    steps: steps.map((step, index) => ({...step, order: index + 1})),
    notes,
    baseRecipes,
  });
}

/**
 * Sprawdzenie przed zapisem: czy wskazanie tych baz nie tworzy cyklu. Osobna
 * funkcja, bo formularz musi zablokować zapis, zanim przepis w ogóle powstanie
 * (a wtedy nie ma jeszcze czego rozwijać).
 */
export function detectCycle(
  recipeId: Id,
  baseRecipeIds: readonly Id[],
  recipeById: (id: Id) => Recipe | undefined,
): boolean {
  const stack: Id[] = [...baseRecipeIds];
  const seen = new Set<Id>();

  while (stack.length > 0) {
    const currentId = stack.pop();
    if (!currentId) {
      break;
    }
    if (currentId === recipeId) {
      return true;
    }
    if (seen.has(currentId)) {
      continue;
    }
    seen.add(currentId);

    const current = recipeById(currentId);
    if (current) {
      stack.push(...current.baseRecipeIds);
    }
  }

  return false;
}

/** Głębokość drzewa baz; potrzebna, żeby nie przekroczyć `MAX_RECIPE_DEPTH`. */
export function compositionDepth(
  baseRecipeIds: readonly Id[],
  recipeById: (id: Id) => Recipe | undefined,
  visited: ReadonlySet<Id> = new Set(),
): number {
  let deepest = 0;

  for (const baseId of baseRecipeIds) {
    if (visited.has(baseId)) {
      continue;
    }
    const base = recipeById(baseId);
    if (!base) {
      continue;
    }
    const depth =
      1 +
      compositionDepth(
        base.baseRecipeIds,
        recipeById,
        new Set([...visited, baseId]),
      );
    deepest = Math.max(deepest, depth);
  }

  return deepest;
}

/** Kroki przeskalowane do liczby porcji — składniki, nie opisy. */
export function scaleFactor(servings: number, defaultServings: number): number {
  if (defaultServings <= 0) {
    return 1;
  }
  return servings / defaultServings;
}
