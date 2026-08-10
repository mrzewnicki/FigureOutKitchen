import {FoodLookupError} from './types';

const OFF_PRODUCT_URL =
  'https://world.openfoodfacts.org/api/v2/product';

const DEFAULT_TIMEOUT_MS = 10_000;

/** Ogranicza odpowiedź — pełny produkt OFF bywa >100 KB i pada na słabszych sieciach. */
const OFF_PRODUCT_FIELDS = [
  'product_name',
  'product_name_pl',
  'generic_name',
  'generic_name_pl',
  'abbreviated_product_name',
  'brands',
  'categories',
  'categories_tags',
  'quantity',
  'product_quantity',
  'product_quantity_unit',
  'allergens_tags',
  'ingredients_text',
  'ingredients_text_pl',
  'nutriments',
].join(',');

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
 * Wymaga opisowego User-Agent; `status: 0` / HTTP 404 = brak produktu.
 * Android często nadpisuje nagłówek `User-Agent`, więc duplikujemy w `X-User-Agent`.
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
        const url =
          `${OFF_PRODUCT_URL}/${encodeURIComponent(barcode)}.json` +
          `?fields=${encodeURIComponent(OFF_PRODUCT_FIELDS)}`;

        const response = await fetchImpl(url, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'User-Agent': options.userAgent,
            // RN/OkHttp na Androidzie bywa nadpisuje User-Agent — OFF czyta też ten nagłówek.
            'X-User-Agent': options.userAgent,
          },
          signal: controller.signal,
        });

        // OFF v2: nieznany kod → HTTP 404 + JSON {status:0}.
        if (response.status === 404) {
          return {ok: true, status: 0, barcode};
        }

        if (!response.ok) {
          return {
            ok: false,
            error: {
              code: 'network',
              message: `OFF HTTP ${response.status}`,
            },
          };
        }

        let body: {
          status?: number | string;
          code?: string;
          product?: Record<string, unknown>;
        };
        try {
          body = (await response.json()) as typeof body;
        } catch {
          return {
            ok: false,
            error: {
              code: 'parse',
              message: 'OFF: odpowiedź nie jest JSON',
            },
          };
        }

        const statusNum =
          typeof body.status === 'string'
            ? Number(body.status)
            : body.status;

        if (statusNum === 0 || !body.product) {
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
