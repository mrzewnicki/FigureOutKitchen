import {appConfig} from '@/config/appConfig';
import {err, ok} from '@/domain/result';

import {AiCompletionSuccess, AiError, AiResult} from './types';

const OPENAI_CHAT_URL = 'https://api.openai.com/v1/chat/completions';
const DEFAULT_TIMEOUT_MS = 12_000;
const MAX_NETWORK_RETRIES = 1;

export interface AiImageInput {
  base64: string;
  mimeType: string;
}

export interface CompleteChatJsonOptions {
  systemPrompt: string;
  userContent: string;
  temperature: number;
  /** Opcjonalne zdjęcia (OCR etykiety) — multimodal content OpenAI. */
  images?: AiImageInput[];
  signal?: AbortSignal;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

type AbortReason = 'timeout' | 'cancelled';

function aiError(code: AiError['code'], message: string): AiError {
  return {code, message};
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'AbortError' || error.message.includes('aborted'))
  );
}

function resolveAbortReason(
  signal: AbortSignal | undefined,
  ownReason: AbortReason | undefined,
): AbortReason {
  if (ownReason) {
    return ownReason;
  }
  if (signal?.aborted) {
    return 'cancelled';
  }
  return 'timeout';
}

/**
 * Jedyny transport do OpenAI (docs/06-features/09-ai.md).
 * Model i klucz wyłącznie z `appConfig.openAi`. Timeout 12 s, jedno ponowienie
 * przy błędzie sieciowym. Anulowanie przez AbortSignal.
 */
export async function completeChatJson(
  options: CompleteChatJsonOptions,
): Promise<AiResult<AiCompletionSuccess>> {
  const apiKey = appConfig.openAi.apiKey.trim();
  if (!apiKey) {
    return err(
      aiError('not_configured', 'OpenAI API key is not configured'),
    );
  }

  const model = appConfig.openAi.model;
  if (!model) {
    return err(aiError('not_configured', 'OpenAI model is not configured'));
  }

  if (options.signal?.aborted) {
    return err(aiError('cancelled', 'AI request cancelled'));
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;

  let networkAttempts = 0;

  while (true) {
    const result = await attemptOnce({
      apiKey,
      model,
      systemPrompt: options.systemPrompt,
      userContent: options.userContent,
      temperature: options.temperature,
      images: options.images,
      signal: options.signal,
      timeoutMs,
      fetchImpl,
    });

    if (result.ok) {
      return result;
    }

    if (result.error.code === 'network' && networkAttempts < MAX_NETWORK_RETRIES) {
      networkAttempts += 1;
      continue;
    }

    return result;
  }
}

async function attemptOnce(input: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  userContent: string;
  temperature: number;
  images?: AiImageInput[];
  signal?: AbortSignal;
  timeoutMs: number;
  fetchImpl: typeof fetch;
}): Promise<AiResult<AiCompletionSuccess>> {
  const controller = new AbortController();
  let ownReason: AbortReason | undefined;

  const onExternalAbort = () => {
    ownReason = 'cancelled';
    controller.abort();
  };

  if (input.signal) {
    if (input.signal.aborted) {
      return err(aiError('cancelled', 'AI request cancelled'));
    }
    input.signal.addEventListener('abort', onExternalAbort, {once: true});
  }

  const timer = setTimeout(() => {
    ownReason = 'timeout';
    controller.abort();
  }, input.timeoutMs);

  try {
    const response = await input.fetchImpl(OPENAI_CHAT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: input.model,
        temperature: input.temperature,
        response_format: {type: 'json_object'},
        messages: [
          {role: 'system', content: input.systemPrompt},
          {role: 'user', content: buildUserContent(input.userContent, input.images)},
        ],
      }),
      signal: controller.signal,
    });

    if (response.status === 401) {
      return err(aiError('unauthorized', 'OpenAI unauthorized'));
    }
    if (response.status === 429) {
      return err(aiError('rate_limit', 'OpenAI rate limit'));
    }
    if (response.status === 400 || response.status === 422) {
      return err(
        aiError('invalid_response', `OpenAI HTTP ${response.status}`),
      );
    }
    if (!response.ok) {
      return err(
        aiError('network', `OpenAI HTTP ${response.status}`),
      );
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return err(aiError('invalid_response', 'OpenAI response is not JSON'));
    }

    const parsed = extractCompletion(body, input.model);
    if (!parsed.ok) {
      return parsed;
    }
    return parsed;
  } catch (error) {
    if (isAbortError(error) || controller.signal.aborted) {
      const reason = resolveAbortReason(input.signal, ownReason);
      return err(
        aiError(
          reason,
          reason === 'cancelled' ? 'AI request cancelled' : 'OpenAI timeout',
        ),
      );
    }
    return err(
      aiError(
        'network',
        error instanceof Error ? error.message : 'OpenAI network error',
      ),
    );
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener('abort', onExternalAbort);
  }
}

type OpenAiUserContent =
  | string
  | Array<
      | {type: 'text'; text: string}
      | {type: 'image_url'; image_url: {url: string}}
    >;

function buildUserContent(
  text: string,
  images: AiImageInput[] | undefined,
): OpenAiUserContent {
  if (!images || images.length === 0) {
    return text;
  }

  return [
    {type: 'text', text},
    ...images.map(image => ({
      type: 'image_url' as const,
      image_url: {
        url: `data:${image.mimeType};base64,${image.base64}`,
      },
    })),
  ];
}

function extractCompletion(
  body: unknown,
  fallbackModel: string,
): AiResult<AiCompletionSuccess> {
  if (typeof body !== 'object' || body === null) {
    return err(aiError('invalid_response', 'OpenAI body is not an object'));
  }

  const record = body as {
    choices?: Array<{message?: {content?: unknown}}>;
    model?: unknown;
    usage?: {prompt_tokens?: unknown; completion_tokens?: unknown};
  };

  const contentText = record.choices?.[0]?.message?.content;
  if (typeof contentText !== 'string' || contentText.trim().length === 0) {
    return err(aiError('invalid_response', 'OpenAI message content missing'));
  }

  let content: unknown;
  try {
    content = JSON.parse(contentText) as unknown;
  } catch {
    return err(aiError('invalid_response', 'OpenAI content is not JSON'));
  }

  const model =
    typeof record.model === 'string' && record.model.length > 0
      ? record.model
      : fallbackModel;

  const inputTokens = record.usage?.prompt_tokens;
  const outputTokens = record.usage?.completion_tokens;
  const tokens =
    typeof inputTokens === 'number' && typeof outputTokens === 'number'
      ? {input: inputTokens, output: outputTokens}
      : undefined;

  return ok({content, model, tokens});
}
