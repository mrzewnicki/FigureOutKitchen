import {completeChatJson} from '../aiClient';
import {RECIPE_SUGGESTION_SYSTEM_PROMPT} from '../prompts';
import {
  parseRecipeSuggestionResponse,
  RecipeSuggestionResponse,
} from '../schemas';
import {AiResult} from '../types';
import {toInvalidResponse, withDailyLimit} from '../withDailyLimit';

export interface SuggestRecipesInput {
  products: Array<{name: string; amount?: number; unit?: string}>;
  equipment: string[];
  preferenceTags?: string[];
  maxTimeMinutes?: number;
}

/** AI #3 — propozycje nowych przepisów spoza bazy użytkownika. */
export async function suggestRecipes(
  input: SuggestRecipesInput,
  options?: {signal?: AbortSignal},
): Promise<AiResult<RecipeSuggestionResponse>> {
  return withDailyLimit(
    {
      useCase: 'recipe_suggestion',
      promptSummary: `recipe_suggestion:${input.products.length} products`,
    },
    async () => {
      const completion = await completeChatJson({
        systemPrompt: RECIPE_SUGGESTION_SYSTEM_PROMPT,
        userContent: JSON.stringify(input),
        temperature: 0.7,
        signal: options?.signal,
      });

      if (!completion.ok) {
        return {
          ok: false,
          error: completion.error,
          responseSummary: completion.error.code,
        };
      }

      const parsed = parseRecipeSuggestionResponse(completion.value.content);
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
        responseSummary: parsed.value.suggestions
          .map(item => item.name)
          .join(', '),
        tokens: completion.value.tokens,
      };
    },
  );
}
