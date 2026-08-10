import {completeChatJson} from '../aiClient';
import {INGREDIENT_LABEL_OCR_SYSTEM_PROMPT} from '../prompts';
import {
  IngredientLabelOcrResponse,
  parseIngredientLabelOcrResponse,
} from '../schemas';
import {AiResult} from '../types';
import {toInvalidResponse, withDailyLimit} from '../withDailyLimit';

const OCR_TIMEOUT_MS = 20_000;

export interface ScanIngredientLabelInput {
  imageBase64: string;
  mimeType: string;
}

/**
 * AI #5 — OCR składu z etykiety. Model przepisuje widoczne pola; użytkownik
 * zatwierdza każde pole przed zapisem. Timeout 20 s (obraz).
 */
export async function scanIngredientLabel(
  input: ScanIngredientLabelInput,
  options?: {signal?: AbortSignal},
): Promise<AiResult<IngredientLabelOcrResponse>> {
  return withDailyLimit(
    {
      useCase: 'ingredient_label_ocr',
      promptSummary: 'ingredient_label_ocr:package_label',
    },
    async () => {
      const completion = await completeChatJson({
        systemPrompt: INGREDIENT_LABEL_OCR_SYSTEM_PROMPT,
        userContent: JSON.stringify({
          action:
            'Odczytaj dane produktu z załączonego zdjęcia etykiety opakowania. Zwróć JSON zgodny ze schematem systemowym.',
        }),
        images: [
          {
            base64: input.imageBase64,
            mimeType: input.mimeType,
          },
        ],
        temperature: 0.1,
        timeoutMs: OCR_TIMEOUT_MS,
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

      const parsed = parseIngredientLabelOcrResponse(completion.value.content);
      if (!parsed.ok) {
        return {
          ok: false,
          error: toInvalidResponse(parsed.error),
          model: completion.value.model,
          responseSummary: 'invalid_response',
          tokens: completion.value.tokens,
        };
      }

      const fields = [
        parsed.value.name ? 'name' : undefined,
        parsed.value.brand ? 'brand' : undefined,
        parsed.value.ingredientsText ? 'ingredients' : undefined,
        parsed.value.nutrition ? 'nutrition' : undefined,
        parsed.value.package ? 'package' : undefined,
      ].filter(Boolean);

      return {
        ok: true,
        value: parsed.value,
        model: completion.value.model,
        responseSummary: `ocr:${parsed.value.confidence}:${fields.join(',')}`,
        tokens: completion.value.tokens,
      };
    },
  );
}
