import {appConfig} from '@/config/appConfig';
import {
  countTodayRequests,
  writeAiRequestLog,
} from '@/data/repositories/aiRequestRepository';
import {err, ok} from '@/domain/result';
import {
  AI_DAILY_REQUEST_LIMIT,
  AiRequestLogDraft,
  AiUseCase,
} from '@/domain/types';

import {AiCompletionTokens, AiError, AiResult} from './types';

const SUMMARY_MAX = 240;

export interface DailyLimitAudit {
  useCase: AiUseCase;
  promptSummary: string;
}

export interface AiRunSuccess<T> {
  ok: true;
  value: T;
  model: string;
  responseSummary: string;
  tokens?: AiCompletionTokens;
}

export interface AiRunFailure {
  ok: false;
  error: AiError;
  model?: string;
  responseSummary?: string;
  tokens?: AiCompletionTokens;
}

export type AiRunResult<T> = AiRunSuccess<T> | AiRunFailure;

function truncateSummary(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= SUMMARY_MAX) {
    return trimmed;
  }
  return `${trimmed.slice(0, SUMMARY_MAX - 1)}…`;
}

export async function assertUnderDailyLimit(): Promise<AiResult<number>> {
  const used = await countTodayRequests();
  if (used >= AI_DAILY_REQUEST_LIMIT) {
    return err({
      code: 'daily_limit',
      message: `Daily AI limit of ${AI_DAILY_REQUEST_LIMIT} reached`,
    });
  }
  return ok(used);
}

/**
 * Sprawdza dzienny limit, wykonuje wywołanie i zapisuje AiRequestLog.
 * Logujemy każde dojście do API (sukces lub błąd po sprawdzeniu limitu).
 */
export async function withDailyLimit<T>(
  audit: DailyLimitAudit,
  run: () => Promise<AiRunResult<T>>,
): Promise<AiResult<T>> {
  const gate = await assertUnderDailyLimit();
  if (!gate.ok) {
    return gate;
  }

  const result = await run();

  const skipAudit =
    !result.ok &&
    (result.error.code === 'not_configured' ||
      result.error.code === 'cancelled');

  if (!skipAudit) {
    const model = result.model ?? (appConfig.openAi.model || 'unknown');
    const responseSummary = truncateSummary(
      result.responseSummary ?? (result.ok ? 'ok' : result.error.code),
    );

    try {
      await writeAiRequestLog({
        useCase: audit.useCase,
        model,
        promptSummary: truncateSummary(audit.promptSummary),
        responseSummary,
        tokens: result.tokens as AiRequestLogDraft['tokens'],
        createdAt: new Date(),
      });
    } catch (error) {
      console.warn('Nie udało się zapisać AiRequestLog:', error);
    }
  }

  if (result.ok) {
    return ok(result.value);
  }
  return err(result.error);
}

export function toInvalidResponse(message: string): AiError {
  return {code: 'invalid_response', message};
}
