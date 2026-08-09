import {Id, NutritionFacts, Quantity} from './common';

/**
 * `base` to element wielokrotnego użytku (ciasto, sos), `addon` rozbudowuje bazę,
 * `complete` jest daniem samodzielnym. Kompozycja przez `baseRecipeIds`
 * (docs/06-features/03-recipes.md).
 */
export type RecipeKind = 'complete' | 'base' | 'addon';

export const RECIPE_KINDS: readonly RecipeKind[] = ['complete', 'base', 'addon'];

export type NoteKind = 'tip' | 'suggestion' | 'warning';

export const NOTE_KINDS: readonly NoteKind[] = ['tip', 'suggestion', 'warning'];

export interface RecipeNote {
  kind: NoteKind;
  text: string;
}

/**
 * Składnik bez `productId` jest tekstowy — nie wchodzi do obliczeń odżywczych
 * ani do listy braków, bo nie wiemy, co dokładnie oznacza.
 */
export interface RecipeIngredient {
  id: Id;
  productId?: Id;
  freeText?: string;
  quantity: Quantity;
  optional: boolean;
  note?: string;
}

export interface RecipeStep {
  id: Id;
  /** 1..n, ciągłe — przy usunięciu kroku przenumerowujemy. */
  order: number;
  description: string;
  notes: RecipeNote[];
  durationMinutes?: number;
  equipmentIds: Id[];
}

export interface RecipeNutritionCache {
  perRecipe: NutritionFacts;
  perServing: NutritionFacts;
  /** 0..1 — udział składników z pełnymi danymi. */
  coverage: number;
  inputsHash: string;
  computedAt: Date;
}

export interface Recipe {
  id: Id;
  name: string;
  nameNormalized: string;
  kind: RecipeKind;
  tags: string[];
  description?: string;
  /** Ścieżki w Firebase Storage. */
  photos: string[];
  baseRecipeIds: Id[];
  ingredients: RecipeIngredient[];
  equipmentIds: Id[];
  steps: RecipeStep[];
  notes: RecipeNote[];
  prepTimeMinutes?: number;
  defaultServings: number;
  isFavorite: boolean;
  isAlwaysReady: boolean;
  nutritionCache?: RecipeNutritionCache;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

export type RecipeDraft = Omit<
  Recipe,
  'id' | 'nameNormalized' | 'createdAt' | 'updatedAt' | 'schemaVersion'
>;
