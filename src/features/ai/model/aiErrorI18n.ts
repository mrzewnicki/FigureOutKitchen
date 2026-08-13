import {AiErrorCode} from '@/services/ai/types';

export type AiErrorI18nKey =
  | 'ai.error.network'
  | 'ai.error.timeout'
  | 'ai.error.unauthorized'
  | 'ai.error.rate_limit'
  | 'ai.error.invalid_response'
  | 'ai.error.daily_limit'
  | 'ai.error.not_configured'
  | 'ai.error.generic';

const ERROR_KEY: Record<AiErrorCode, AiErrorI18nKey> = {
  network: 'ai.error.network',
  timeout: 'ai.error.timeout',
  unauthorized: 'ai.error.unauthorized',
  rate_limit: 'ai.error.rate_limit',
  invalid_response: 'ai.error.invalid_response',
  daily_limit: 'ai.error.daily_limit',
  not_configured: 'ai.error.not_configured',
  cancelled: 'ai.error.generic',
};

/** Klucz i18n dla kodu błędu AI (toast / AiRequestStatus). */
export function aiErrorI18nKey(code: AiErrorCode): AiErrorI18nKey {
  return ERROR_KEY[code];
}
