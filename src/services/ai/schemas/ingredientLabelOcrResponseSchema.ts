import {z} from 'zod';

/**
 * Schemat odpowiedzi AI #5 (OCR etykiety).
 *
 * ŚWIADOMY WYJĄTEK od `validateNoNutrition`: ten use case wyłącznie przepisuje
 * wartości odżywcze widoczne na zdjęciu opakowania — nie liczy ich.
 * Nie wywołuj tu validateNoNutrition. Dokumentacja: docs/06-features/09-ai.md.
 */

const packageUnitSchema = z.enum(['mg', 'g', 'kg', 'ml', 'l', 'piece']);

const nutritionSchema = z
  .object({
    kcal: z.number().nonnegative().optional(),
    protein: z.number().nonnegative().optional(),
    fat: z.number().nonnegative().optional(),
    saturatedFat: z.number().nonnegative().optional(),
    carbs: z.number().nonnegative().optional(),
    sugars: z.number().nonnegative().optional(),
    fiber: z.number().nonnegative().optional(),
    salt: z.number().nonnegative().optional(),
    sodium: z.number().nonnegative().optional(),
    micro: z.record(z.string(), z.number().nonnegative()).optional(),
  })
  .strict();

export const ingredientLabelOcrResponseSchema = z
  .object({
    name: z.string().min(1).optional(),
    brand: z.string().min(1).optional(),
    ingredientsText: z.string().min(1).optional(),
    allergens: z.array(z.string().min(1)).optional(),
    nutritionBasis: z.enum(['per_100g', 'per_100ml']).optional(),
    nutrition: nutritionSchema.optional(),
    package: z
      .object({
        amount: z.number().positive().optional(),
        unit: packageUnitSchema.optional(),
      })
      .strict()
      .optional(),
    confidence: z.enum(['high', 'medium', 'low']),
    /**
     * Cyfry EAN-8 / EAN-13 widoczne na opakowaniu (AI przepisuje; walidacja
     * checksum po stronie aplikacji — `extractValidBarcodes`).
     */
    barcodes: z.array(z.string().min(1)).optional(),
  })
  .strict();

export type IngredientLabelOcrResponse = z.infer<
  typeof ingredientLabelOcrResponseSchema
>;

export function parseIngredientLabelOcrResponse(
  raw: unknown,
):
  | {ok: true; value: IngredientLabelOcrResponse}
  | {ok: false; error: string} {
  // Celowo bez validateNoNutrition — patrz komentarz na górze pliku.
  const parsed = ingredientLabelOcrResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Invalid ingredient label OCR response',
    };
  }
  return {ok: true, value: parsed.data};
}
