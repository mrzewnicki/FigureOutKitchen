import {appConfig} from '@/config/appConfig';
import {ProductDraft} from '@/domain/types';

import {normalizeBarcode, isValidEan} from './barcode';
import {createOpenFoodFactsClient, OpenFoodFactsClient} from './openFoodFactsClient';
import {mapOpenFoodFactsProduct} from './mappers/mapOpenFoodFacts';
import {mapUsdaFood} from './mappers/mapUsda';
import {createUsdaClient, UsdaClient} from './usdaClient';
import {
  CatalogLookup,
  FoodLookupResult,
  ResolvedFoodProduct,
} from './types';

export interface FoodCachePort {
  findByBarcode: (barcode: string) => Promise<
    | {provider: 'off' | 'usda'; externalId: string; draft: ProductDraft}
    | undefined
  >;
  save: (entry: {
    provider: 'off' | 'usda';
    externalId: string;
    barcode?: string;
    draft: ProductDraft;
    fetchedAt: Date;
  }) => Promise<void>;
}

export interface FoodSourceResolverDeps {
  catalog: CatalogLookup;
  foodCache: FoodCachePort;
  offClient?: OpenFoodFactsClient;
  usdaClient?: UsdaClient;
  /** Gdy false, pomija USDA (np. brak klucza). */
  enableUsda?: boolean;
  userAgent?: string;
}

/**
 * Jedyny punkt wejścia do rozpoznania produktu po kodzie — docs/05.
 * Kolejność: katalog użytkownika → foodCache → OFF → USDA (opcjonalnie).
 */
export function createFoodSourceResolver(deps: FoodSourceResolverDeps) {
  const offClient =
    deps.offClient ??
    createOpenFoodFactsClient({
      userAgent:
        deps.userAgent ??
        `FigureOutKitchen/${appConfig.appVersion ?? '0.1.0'} (android; rozgryzamy-kuchnie)`,
    });
  const usdaClient = deps.usdaClient ?? createUsdaClient();
  const enableUsda =
    deps.enableUsda ?? Boolean(appConfig.usdaApiKey?.length);

  return {
    async lookupByBarcode(rawBarcode: string): Promise<FoodLookupResult> {
      const barcode = normalizeBarcode(rawBarcode);
      if (!barcode || !isValidEan(barcode)) {
        return {
          ok: false,
          error: {
            code: 'invalid_barcode',
            message: 'Niepoprawny kod EAN',
          },
        };
      }

      const fromCatalog = deps.catalog.findByBarcode(barcode);
      if (fromCatalog) {
        return {
          ok: true,
          value: {source: 'catalog', product: fromCatalog},
        };
      }

      const cached = await deps.foodCache.findByBarcode(barcode);
      if (cached) {
        return {
          ok: true,
          value: {
            source: 'foodCache',
            draft: cached.draft,
            externalId: cached.externalId,
          },
        };
      }

      const off = await offClient.fetchByBarcode(barcode);
      if (!off.ok) {
        return {ok: false, error: off.error};
      }

      if (off.status === 1) {
        const mapped = mapOpenFoodFactsProduct(barcode, off.product);
        if (!mapped) {
          // Produkt jest w OFF, ale nie da się zmapować — i tak pozwalamy
          // przejść do ręcznego uzupełnienia zamiast blokować skan.
          return {ok: true, value: emptyResult()};
        }
        try {
          await deps.foodCache.save({
            provider: 'off',
            externalId: mapped.externalId,
            barcode,
            draft: mapped.draft,
            fetchedAt: new Date(),
          });
        } catch {
          // Cache jest optymalizacją — błąd zapisu nie może psuć skanu (APK / reguły).
        }
        return {
          ok: true,
          value: {
            source: 'off',
            draft: mapped.draft,
            externalId: mapped.externalId,
          },
        };
      }

      if (enableUsda) {
        const usda = await usdaClient.searchByQuery(barcode);
        if (usda.ok) {
          const mapped = mapUsdaFood(usda.food);
          if (mapped) {
            const draft: ProductDraft = {
              ...mapped.draft,
              barcodes: [barcode],
            };
            try {
              await deps.foodCache.save({
                provider: 'usda',
                externalId: mapped.externalId,
                barcode,
                draft,
                fetchedAt: new Date(),
              });
            } catch {
              // Cache jest optymalizacją — błąd zapisu nie może psuć skanu.
            }
            return {
              ok: true,
              value: {
                source: 'usda',
                draft,
                externalId: mapped.externalId,
              },
            };
          }
        }
      }

      return {
        ok: true,
        value: emptyResult(),
      };
    },
  };
}

function emptyResult(): ResolvedFoodProduct {
  return {source: 'none'};
}

export type FoodSourceResolver = ReturnType<typeof createFoodSourceResolver>;
