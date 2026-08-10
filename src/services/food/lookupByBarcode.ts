import {
  findFoodCacheByBarcode,
  saveFoodCacheEntry,
} from '@/data/repositories/foodCacheRepository';
import {findProductByBarcode} from '@/data/repositories/productRepository';
import {useProductsStore} from '@/features/products/store/useProductsStore';

import {appConfig} from '@/config/appConfig';

import {createFoodSourceResolver} from './foodSourceResolver';
import {FoodLookupResult} from './types';

/**
 * Runtime lookup po kodzie: store katalogu → Firestore foodCache → OFF → USDA.
 */
export async function lookupProductByBarcode(
  barcode: string,
): Promise<FoodLookupResult> {
  const resolver = createFoodSourceResolver({
    catalog: {
      findByBarcode: code => {
        const fromStore = useProductsStore
          .getState()
          .products.find(product => product.barcodes.includes(code));
        return fromStore;
      },
    },
    foodCache: {
      findByBarcode: async code => {
        const entry = await findFoodCacheByBarcode(code);
        if (!entry) {
          return undefined;
        }
        return {
          provider: entry.provider,
          externalId: entry.externalId,
          draft: entry.draft,
        };
      },
      save: async entry => {
        await saveFoodCacheEntry(entry);
      },
    },
    userAgent: `FigureOutKitchen/${appConfig.appVersion} (android; rozgryzamy-kuchnie)`,
  });

  const result = await resolver.lookupByBarcode(barcode);
  if (result.ok && result.value.source === 'catalog') {
    return result;
  }

  // Fallback: gdy store jeszcze nie zsynchronizowany, sprawdź Firestore.
  if (!result.ok || result.value.source === 'none') {
    const remote = await findProductByBarcode(
      barcode.replace(/\D/g, ''),
    ).catch(() => undefined);
    if (remote) {
      return {ok: true, value: {source: 'catalog', product: remote}};
    }
  }

  return result;
}
