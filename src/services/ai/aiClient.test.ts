import {completeChatJson} from './aiClient';

jest.mock('@/config/appConfig', () => ({
  appConfig: {
    openAi: {
      apiKey: 'test-key',
      model: 'gpt-4o-mini',
    },
  },
}));

describe('completeChatJson', () => {
  it('maps 401 to unauthorized', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    const result = await completeChatJson({
      systemPrompt: 'sys',
      userContent: '{}',
      temperature: 0,
      fetchImpl,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('unauthorized');
    }
  });

  it('maps 429 to rate_limit', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: false,
      status: 429,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    const result = await completeChatJson({
      systemPrompt: 'sys',
      userContent: '{}',
      temperature: 0,
      fetchImpl,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('rate_limit');
    }
  });

  it('retries once on network failure then succeeds', async () => {
    const fetchImpl = jest
      .fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          model: 'gpt-4o-mini',
          choices: [{message: {content: '{"substitutes":[]}'}}],
          usage: {prompt_tokens: 1, completion_tokens: 2},
        }),
      }) as unknown as typeof fetch;

    const result = await completeChatJson({
      systemPrompt: 'sys',
      userContent: '{}',
      temperature: 0,
      fetchImpl,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.content).toEqual({substitutes: []});
      expect(result.value.tokens).toEqual({input: 1, output: 2});
    }
  });

  it('returns cancelled when signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await completeChatJson({
      systemPrompt: 'sys',
      userContent: '{}',
      temperature: 0,
      signal: controller.signal,
      fetchImpl: jest.fn() as unknown as typeof fetch,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('cancelled');
    }
  });

  it('rejects non-JSON message content as invalid_response', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{message: {content: 'not-json'}}],
      }),
    })) as unknown as typeof fetch;

    const result = await completeChatJson({
      systemPrompt: 'sys',
      userContent: '{}',
      temperature: 0,
      fetchImpl,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('invalid_response');
    }
  });
});
