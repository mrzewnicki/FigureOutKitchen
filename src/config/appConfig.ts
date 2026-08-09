import {
  GOOGLE_WEB_CLIENT_ID,
  OPENAI_API_KEY,
  OPENAI_MODEL,
  PIN_HASH,
  USDA_API_KEY,
} from '@env';

/**
 * Wartości wstrzykiwane na etapie budowania z pliku .env.
 * Sekrety nie trafiają do repozytorium — patrz docs/08-security-and-auth.md.
 */
/** Domyślny model OpenAI (plan/roadmap D3) — nadpisywalny przez OPENAI_MODEL. */
const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

export const appConfig = {
  appVersion: '0.1.0',
  pinHash: PIN_HASH ?? '',
  openAi: {
    apiKey: OPENAI_API_KEY ?? '',
    model: OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL,
  },
  usdaApiKey: USDA_API_KEY ?? '',
  googleWebClientId: GOOGLE_WEB_CLIENT_ID ?? '',
} as const;

export function isPinConfigured(): boolean {
  return appConfig.pinHash.length > 0;
}
