import {z} from 'zod';

import {validateNoNutrition} from './noNutrition';

const substituteItemSchema = z.object({
  name: z.string().min(1),
  ratio: z.string().min(1),
  reason: z.string().min(1),
  caution: z.string().min(1).optional(),
  availableInPantry: z.boolean(),
});

export const substituteResponseSchema = z.object({
  substitutes: z.array(substituteItemSchema).max(3),
});

export type SubstituteResponse = z.infer<typeof substituteResponseSchema>;

export function parseSubstituteResponse(
  raw: unknown,
):
  | {ok: true; value: SubstituteResponse}
  | {ok: false; error: string} {
  const nutrition = validateNoNutrition(raw);
  if (!nutrition.ok) {
    return nutrition;
  }
  const parsed = substituteResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid substitute response',
    };
  }
  return {ok: true, value: parsed.data};
}
