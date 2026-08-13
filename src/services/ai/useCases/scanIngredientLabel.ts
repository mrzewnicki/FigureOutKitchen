import {completeChatJson} from '../aiClient';
import {INGREDIENT_LABEL_OCR_SYSTEM_PROMPT} from '../prompts';
import {
  IngredientLabelOcrResponse,
  parseIngredientLabelOcrResponse,
} from '../schemas';
import {AiResult} from '../types';
import {toInvalidResponse, withDailyLimit} from '../withDailyLimit';

const OCR_TIMEOUT_MS = 20_000;
const OCR_MULTI_TIMEOUT_MS = 35_000;

export interface ScanIngredientLabelImage {
  base64: string;
  mimeType: string;
}

export interface ScanIngredientLabelInput {
  /** Jedno lub więcej zdjęć tego samego opakowania (kolejność dowolna). */
  images: ScanIngredientLabelImage[];
}

/**
 * AI #5 — OCR składu z etykiety. Model przepisuje widoczne pola; użytkownik
 * zatwierdza każde pole przed zapisem. Przy wielu zdjęciach łączy kontekst.
 */
export async function scanIngredientLabel(
  input: ScanIngredientLabelInput,
  options?: {signal?: AbortSignal},
): Promise<AiResult<IngredientLabelOcrResponse>> {
  const images = input.images.filter(
    image => image.base64.trim().length > 0,
  );
  if (images.length === 0) {
    return {
      ok: false,
      error: {
        code: 'invalid_response',
        message: 'No images provided for ingredient label OCR',
      },
    };
  }

  const multi = images.length > 1;

  return withDailyLimit(
    {
      useCase: 'ingredient_label_ocr',
      promptSummary: `ingredient_label_ocr:package_label:x${images.length}`,
    },
    async () => {
      const completion = await completeChatJson({
        systemPrompt: INGREDIENT_LABEL_OCR_SYSTEM_PROMPT,
        userContent: JSON.stringify({
          action: multi
            ? 'Odczytaj dane produktu z załączonych zdjęć etykiety (dowolny język nadruku). To ten sam produkt (różne kąty / miejsca nalepek). Połącz kontekst w jeden JSON zgodny ze schematem systemowym. Pola name, brand, ingredientsText zawsze po polsku.'
            : 'Odczytaj dane produktu z załączonego zdjęcia etykiety opakowania (dowolny język nadruku). Zwróć JSON zgodny ze schematem systemowym. Pola name, brand, ingredientsText zawsze po polsku.',
          imageCount: images.length,
          mergeContext: multi,
          outputLanguage: 'pl',
        }),
        images: images.map(image => ({
          base64: image.base64,
          mimeType: image.mimeType,
        })),
        temperature: 0.1,
        timeoutMs: multi ? OCR_MULTI_TIMEOUT_MS : OCR_TIMEOUT_MS,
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
        responseSummary: `ocr:${parsed.value.confidence}:x${images.length}:${fields.join(',')}`,
        tokens: completion.value.tokens,
      };
    },
  );
}
