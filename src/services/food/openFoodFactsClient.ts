import {FoodLookupError} from './types';

const OFF_PRODUCT_URL =
  'https://world.openfoodfacts.org/api/v2/product';

const DEFAULT_TIMEOUT_MS = 10_000;

export interface OpenFoodFactsClientOptions {
  userAgent: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export type OffFetchResult =
  | {ok: true; status: 1; product: Record<string, unknown>; barcode: string}
  | {ok: true; status: 0; barcode: string}
  | {ok: false; error: FoodLookupError};

/**
 * Klient OFF — docs/05-data-sources.md.
 * Wymaga opisowego User-Agent; `status: 0` = brak produktu.
 */
export function createOpenFoodFactsClient(
  options: OpenFoodFactsClientOptions,
) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    async fetchByBarcode(barcode: string): Promise<OffFetchResult> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchImpl(
          `${OFF_PRODUCT_URL}/${encodeURIComponent(barcode)}.json`,
          {
            method: 'GET',
            headers: {
              Accept: 'application/json',
              'User-Agent': options.userAgent,
            },
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          return {
            ok: false,
            error: {
              code: 'network',
              message: `OFF HTTP ${response.status}`,
            },
          };
        }

        const body = (await response.json()) as {
          status?: number;
          code?: string;
          product?: Record<string, unknown>;
        };

        if (body.status === 0 || !body.product) {
          return {ok: true, status: 0, barcode};
        }

        return {
          ok: true,
          status: 1,
          barcode: String(body.code ?? barcode),
          product: body.product,
        };
      } catch (error) {
        const aborted =
          error instanceof Error &&
          (error.name === 'AbortError' || error.message.includes('aborted'));
        return {
          ok: false,
          error: {
            code: aborted ? 'timeout' : 'network',
            message: aborted
              ? 'OFF timeout'
              : error instanceof Error
                ? error.message
                : 'OFF network error',
          },
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export type OpenFoodFactsClient = ReturnType<typeof createOpenFoodFactsClient>;
