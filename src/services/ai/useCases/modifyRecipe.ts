import {completeChatJson} from '../aiClient';
import {RECIPE_MODIFICATION_SYSTEM_PROMPT} from '../prompts';
import {
  parseRecipeModificationResponse,
  RecipeModificationResponse,
} from '../schemas';
import {AiResult} from '../types';
import {toInvalidResponse, withDailyLimit} from '../withDailyLimit';

export interface ModifyRecipeInput {
  recipe: {
    name: string;
    ingredients: Array<{
      name: string;
      amount: number;
      unit: string;
    }>;
    steps: Array<{order: number; description: string}>;
  };
  goal: string;
  /** Wyliczone przez aplikację — kontekst dla modelu, nie do powtórzenia w odpowiedzi. */
  currentPerServing?: {
    kcal?: number;
    protein?: number;
    fat?: number;
    carbs?: number;
  };
}

/**
 * AI #4 — modyfikacja przepisu. Cel (np. kcal) weryfikuje silnik aplikacji
 * po zastosowaniu zmian — nie ufamy deklaracji modelu.
 */
export async function modifyRecipe(
  input: ModifyRecipeInput,
  options?: {signal?: AbortSignal},
): Promise<AiResult<RecipeModificationResponse>> {
  return withDailyLimit(
    {
      useCase: 'recipe_modification',
      promptSummary: `recipe_modification:${input.recipe.name}`,
    },
    async () => {
      const completion = await completeChatJson({
        systemPrompt: RECIPE_MODIFICATION_SYSTEM_PROMPT,
        userContent: JSON.stringify(input),
        temperature: 0.3,
        signal: options?.signal,
      });

      if (!completion.ok) {
        return {
          ok: false,
          error: completion.error,
          responseSummary: completion.error.code,
        };
      }

      const parsed = parseRecipeModificationResponse(completion.value.content);
      if (!parsed.ok) {
        return {
          ok: false,
          error: toInvalidResponse(parsed.error),
          model: completion.value.model,
          responseSummary: 'invalid_response',
          tokens: completion.value.tokens,
        };
      }

      return {
        ok: true,
        value: parsed.value,
        model: completion.value.model,
        responseSummary: truncate(parsed.value.rationale),
        tokens: completion.value.tokens,
      };
    },
  );
}

function truncate(value: string, max = 120): string {
  const trimmed = value.trim();
  return trimmed.length <= max ? trimmed : `${trimmed.slice(0, max - 1)}…`;
}
