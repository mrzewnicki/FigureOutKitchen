const mockCompleteChatJson = jest.fn();
const mockWithDailyLimit = jest.fn();

jest.mock('../aiClient', () => ({
  completeChatJson: (...args: unknown[]) => mockCompleteChatJson(...args),
}));

jest.mock('../withDailyLimit', () => ({
  withDailyLimit: (...args: unknown[]) => mockWithDailyLimit(...args),
  toInvalidResponse: (message: string) => ({
    code: 'invalid_response',
    message,
  }),
}));

import {scanIngredientLabel} from './scanIngredientLabel';

describe('scanIngredientLabel', () => {
  beforeEach(() => {
    mockCompleteChatJson.mockReset();
    mockWithDailyLimit.mockReset();
    mockWithDailyLimit.mockImplementation(
      async (
        _audit: unknown,
        run: () => Promise<unknown>,
      ) => {
        const result = await run();
        if (
          result &&
          typeof result === 'object' &&
          'ok' in result &&
          (result as {ok: boolean}).ok
        ) {
          return {
            ok: true,
            value: (result as unknown as {value: unknown}).value,
          };
        }
        return {
          ok: false,
          error: (result as unknown as {error: unknown}).error,
        };
      },
    );
  });

  it('sends image multimodal content and parses OCR response', async () => {
    mockCompleteChatJson.mockResolvedValue({
      ok: true,
      value: {
        content: {
          name: 'Mleko',
          nutrition: {kcal: 42, protein: 3.4},
          confidence: 'medium',
        },
        model: 'gpt-4o-mini',
        tokens: {input: 10, output: 20},
      },
    });

    const result = await scanIngredientLabel({
      images: [{base64: 'abc123', mimeType: 'image/jpeg'}],
    });

    expect(mockWithDailyLimit).toHaveBeenCalledWith(
      expect.objectContaining({useCase: 'ingredient_label_ocr'}),
      expect.any(Function),
    );
    expect(mockCompleteChatJson).toHaveBeenCalledWith(
      expect.objectContaining({
        images: [{base64: 'abc123', mimeType: 'image/jpeg'}],
        timeoutMs: 20_000,
        temperature: 0.1,
        userContent: expect.stringContaining('"outputLanguage":"pl"'),
        systemPrompt: expect.stringContaining('zawsze po polsku'),
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.name).toBe('Mleko');
      expect(result.value.nutrition?.kcal).toBe(42);
    }
  });

  it('sends merge context and longer timeout for multiple images', async () => {
    mockCompleteChatJson.mockResolvedValue({
      ok: true,
      value: {
        content: {confidence: 'high', name: 'Jogurt'},
        model: 'gpt-4o-mini',
      },
    });

    const result = await scanIngredientLabel({
      images: [
        {base64: 'a', mimeType: 'image/jpeg'},
        {base64: 'b', mimeType: 'image/jpeg'},
      ],
    });

    expect(mockCompleteChatJson).toHaveBeenCalledWith(
      expect.objectContaining({
        images: [
          {base64: 'a', mimeType: 'image/jpeg'},
          {base64: 'b', mimeType: 'image/jpeg'},
        ],
        timeoutMs: 35_000,
        userContent: expect.stringContaining('"mergeContext":true'),
      }),
    );
    expect(result.ok).toBe(true);
  });

  it('returns invalid_response when schema fails', async () => {
    mockCompleteChatJson.mockResolvedValue({
      ok: true,
      value: {
        content: {name: 'Mleko'},
        model: 'gpt-4o-mini',
      },
    });

    const result = await scanIngredientLabel({
      images: [{base64: 'abc', mimeType: 'image/jpeg'}],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('invalid_response');
    }
  });
});
