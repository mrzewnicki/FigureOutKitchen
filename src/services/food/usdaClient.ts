import {appConfig} from '@/config/appConfig';

import {FoodLookupError} from './types';

const USDA_BASE = 'https://api.nal.usda.gov/fdc/v1';
const DEFAULT_TIMEOUT_MS = 10_000;

export interface UsdaClientOptions {
  apiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export type UsdaFetchResult =
  | {ok: true; food: Record<string, unknown>; fdcId: string}
  | {ok: false; error: FoodLookupError};

export function createUsdaClient(options: UsdaClientOptions = {}) {
  const apiKey = options.apiKey ?? appConfig.usdaApiKey;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    async fetchByFdcId(fdcId: string): Promise<UsdaFetchResult> {
      if (!apiKey) {
        return {
          ok: false,
          error: {code: 'unauthorized', message: 'Brak USDA_API_KEY'},
        };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const url = `${USDA_BASE}/food/${encodeURIComponent(fdcId)}?api_key=${encodeURIComponent(apiKey)}`;
        const response = await fetchImpl(url, {
          method: 'GET',
          headers: {Accept: 'application/json'},
          signal: controller.signal,
        });

        if (response.status === 401 || response.status === 403) {
          return {
            ok: false,
            error: {code: 'unauthorized', message: 'USDA unauthorized'},
          };
        }

        if (response.status === 404) {
          return {
            ok: false,
            error: {code: 'not_found', message: 'USDA not found'},
          };
        }

        if (!response.ok) {
          return {
            ok: false,
            error: {
              code: 'network',
              message: `USDA HTTP ${response.status}`,
            },
          };
        }

        const food = (await response.json()) as Record<string, unknown>;
        return {ok: true, food, fdcId: String(food.fdcId ?? fdcId)};
      } catch (error) {
        const aborted =
          error instanceof Error &&
          (error.name === 'AbortError' || error.message.includes('aborted'));
        return {
          ok: false,
          error: {
            code: aborted ? 'timeout' : 'network',
            message: aborted
              ? 'USDA timeout'
              : error instanceof Error
                ? error.message
                : 'USDA network error',
          },
        };
      } finally {
        clearTimeout(timer);
      }
    },

    async searchByQuery(query: string): Promise<UsdaFetchResult> {
      if (!apiKey) {
        return {
          ok: false,
          error: {code: 'unauthorized', message: 'Brak USDA_API_KEY'},
        };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const url = `${USDA_BASE}/foods/search?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(query)}&pageSize=1`;
        const response = await fetchImpl(url, {
          method: 'GET',
          headers: {Accept: 'application/json'},
          signal: controller.signal,
        });

        if (!response.ok) {
          return {
            ok: false,
            error: {
              code: 'network',
              message: `USDA search HTTP ${response.status}`,
            },
          };
        }

        const body = (await response.json()) as {
          foods?: Record<string, unknown>[];
        };
        const food = body.foods?.[0];
        if (!food) {
          return {
            ok: false,
            error: {code: 'not_found', message: 'USDA search empty'},
          };
        }

        const fdcId = String(food.fdcId ?? '');
        if (!fdcId) {
          return {
            ok: false,
            error: {code: 'parse', message: 'USDA missing fdcId'},
          };
        }

        return this.fetchByFdcId(fdcId);
      } catch (error) {
        const aborted =
          error instanceof Error &&
          (error.name === 'AbortError' || error.message.includes('aborted'));
        return {
          ok: false,
          error: {
            code: aborted ? 'timeout' : 'network',
            message: aborted
              ? 'USDA timeout'
              : error instanceof Error
                ? error.message
                : 'USDA network error',
          },
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export type UsdaClient = ReturnType<typeof createUsdaClient>;
