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

  it('maps 400 to invalid_response without retry', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: false,
      status: 400,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    const result = await completeChatJson({
      systemPrompt: 'sys',
      userContent: '{}',
      temperature: 0,
      fetchImpl,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('invalid_response');
    }
  });

  it('maps 422 to invalid_response without retry', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: false,
      status: 422,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    const result = await completeChatJson({
      systemPrompt: 'sys',
      userContent: '{}',
      temperature: 0,
      fetchImpl,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('invalid_response');
    }
  });

  it('retries once on HTTP 5xx then fails as network', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: false,
      status: 503,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    const result = await completeChatJson({
      systemPrompt: 'sys',
      userContent: '{}',
      temperature: 0,
      fetchImpl,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('network');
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

  it('sends multimodal image content when images are provided', async () => {
    const fetchMock = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'gpt-4o-mini',
        choices: [{message: {content: '{"confidence":"low"}'}}],
      }),
    }));

    const result = await completeChatJson({
      systemPrompt: 'sys',
      userContent: '{"action":"ocr"}',
      temperature: 0,
      images: [{base64: 'abc', mimeType: 'image/jpeg'}],
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalled();
    const callArgs = fetchMock.mock.calls[0] as unknown as [
      string,
      {body: string},
    ];
    const body = JSON.parse(callArgs[1].body) as {
      messages: Array<{role: string; content: unknown}>;
    };
    const userContent = body.messages.find(item => item.role === 'user')
      ?.content;
    expect(Array.isArray(userContent)).toBe(true);
    expect(userContent).toEqual([
      {type: 'text', text: '{"action":"ocr"}'},
      {
        type: 'image_url',
        image_url: {url: 'data:image/jpeg;base64,abc'},
      },
    ]);
  });
});
