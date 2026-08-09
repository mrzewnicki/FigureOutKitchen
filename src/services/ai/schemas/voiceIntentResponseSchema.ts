import {z} from 'zod';

import {validateNoNutrition} from './noNutrition';

/**
 * Intencje z docs/06-features/10-voice-assistant.md.
 * Schema na MVP 3 dla kompletności — wywołanie AI w MVP 4.
 */
export const voiceIntentSchema = z.enum([
  'ADD_PRODUCT',
  'REMOVE_PRODUCT',
  'CHECK_STOCK',
  'FIND_RECIPE',
  'FIND_SUBSTITUTE',
  'ADD_TO_SHOPPING',
  'REMOVE_FROM_SHOPPING',
  'MARK_PURCHASED',
  'NAVIGATE',
  'NEXT_STEP',
  'PREVIOUS_STEP',
  'REPEAT_STEP',
  'READ_STEP',
  'READ_DESCRIPTION',
  'START_TIMER',
  'STOP',
  'UNKNOWN',
]);

export const voiceIntentResponseSchema = z.object({
  intent: voiceIntentSchema,
  entities: z.record(z.string(), z.unknown()),
  confidence: z.number().min(0).max(1),
  missingFields: z.array(z.string()),
});

export type VoiceIntentResponse = z.infer<typeof voiceIntentResponseSchema>;

export function parseVoiceIntentResponse(
  raw: unknown,
):
  | {ok: true; value: VoiceIntentResponse}
  | {ok: false; error: string} {
  const nutrition = validateNoNutrition(raw);
  if (!nutrition.ok) {
    return nutrition;
  }
  const parsed = voiceIntentResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid voice intent response',
    };
  }
  return {ok: true, value: parsed.data};
}
