import {completeChatJson} from '../aiClient';
import {SUBSTITUTE_SYSTEM_PROMPT} from '../prompts';
import {
  parseSubstituteResponse,
  SubstituteResponse,
} from '../schemas';
import {AiResult} from '../types';
import {toInvalidResponse, withDailyLimit} from '../withDailyLimit';

export interface FindSubstituteInput {
  missingIngredient: {
    name: string;
    amount: number;
    unit: string;
  };
  recipeContext?: {
    name: string;
    role?: string;
  };
  availableProducts: string[];
  dietTags?: string[];
}

/**
 * AI #1 — zamiennik składnika. Wartości odżywcze liczy aplikacja, nie model.
 */
export async function findSubstitute(
  input: FindSubstituteInput,
  options?: {signal?: AbortSignal},
): Promise<AiResult<SubstituteResponse>> {
  const products = input.availableProducts.slice(0, 50);

  return withDailyLimit(
    {
      useCase: 'substitute',
      promptSummary: `substitute:${input.missingIngredient.name}`,
    },
    async () => {
      const completion = await completeChatJson({
        systemPrompt: SUBSTITUTE_SYSTEM_PROMPT,
        userContent: JSON.stringify({...input, availableProducts: products}),
        temperature: 0.2,
        signal: options?.signal,
      });

      if (!completion.ok) {
        return {
          ok: false,
          error: completion.error,
          model: undefined,
          responseSummary: completion.error.code,
        };
      }

      const parsed = parseSubstituteResponse(completion.value.content);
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
        responseSummary: parsed.value.substitutes.map(item => item.name).join(', '),
        tokens: completion.value.tokens,
      };
    },
  );
}
