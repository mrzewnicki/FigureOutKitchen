import {z} from 'zod';

import {validateNoNutrition} from './noNutrition';

const recipeSuggestionItemSchema = z.object({
  name: z.string().min(1),
  shortDescription: z.string().min(1),
  usesProducts: z.array(z.string()),
  missingProducts: z.array(z.string()),
  equipmentNeeded: z.array(z.string()),
  estimatedTimeMinutes: z.number().int().nonnegative(),
  steps: z.array(z.string().min(1)).min(1),
});

export const recipeSuggestionResponseSchema = z.object({
  suggestions: z.array(recipeSuggestionItemSchema),
});

export type RecipeSuggestionResponse = z.infer<
  typeof recipeSuggestionResponseSchema
>;

export function parseRecipeSuggestionResponse(
  raw: unknown,
):
  | {ok: true; value: RecipeSuggestionResponse}
  | {ok: false; error: string} {
  const nutrition = validateNoNutrition(raw);
  if (!nutrition.ok) {
    return nutrition;
  }
  const parsed = recipeSuggestionResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? 'Invalid recipe suggestion response',
    };
  }
  return {ok: true, value: parsed.data};
}
