import {z} from 'zod';

import {validateNoNutrition} from './noNutrition';

const unitSchema = z.enum([
  'mg',
  'g',
  'kg',
  'ml',
  'l',
  'piece',
  'package',
]);

const ingredientActionSchema = z.enum([
  'replace',
  'reduce',
  'increase',
  'remove',
  'add',
]);

const modifiedIngredientSchema = z.object({
  name: z.string().min(1),
  action: ingredientActionSchema,
  with: z.string().min(1).optional(),
  amount: z.number().finite().optional(),
  unit: unitSchema.optional(),
});

const modifiedStepSchema = z.object({
  order: z.number().int().positive(),
  description: z.string().min(1),
});

export const recipeModificationResponseSchema = z.object({
  modifiedIngredients: z.array(modifiedIngredientSchema),
  modifiedSteps: z.array(modifiedStepSchema),
  rationale: z.string().min(1),
});

export type RecipeModificationResponse = z.infer<
  typeof recipeModificationResponseSchema
>;

export function parseRecipeModificationResponse(
  raw: unknown,
):
  | {ok: true; value: RecipeModificationResponse}
  | {ok: false; error: string} {
  const nutrition = validateNoNutrition(raw);
  if (!nutrition.ok) {
    return nutrition;
  }
  const parsed = recipeModificationResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Invalid recipe modification response',
    };
  }
  return {ok: true, value: parsed.data};
}
