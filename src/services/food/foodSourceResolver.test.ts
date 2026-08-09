import {Product, ProductDraft} from '@/domain/types';

import {createFoodSourceResolver} from './foodSourceResolver';
import {OpenFoodFactsClient} from './openFoodFactsClient';
import {UsdaClient} from './usdaClient';

const validEan = '3017620422003';

function draft(name: string): ProductDraft {
  return {
    name,
    aliases: [],
    category: 'other',
    defaultUnit: 'g',
    measurement: {},
    nutritionBasis: 'per_100g',
    barcodes: [validEan],
    source: {provider: 'off', externalId: validEan, confidence: 'medium'},
    tags: [],
    allergens: [],
    isArchived: false,
  };
}

function product(name: string): Product {
  const now = new Date();
  return {
    ...draft(name),
    id: 'p1',
    nameNormalized: name.toLowerCase(),
    createdAt: now,
    updatedAt: now,
    schemaVersion: 1,
  };
}

describe('createFoodSourceResolver', () => {
  it('returns catalog hit before cache/network', async () => {
    const catalogProduct = product('Nutella');
    const foodCache = {
      findByBarcode: jest.fn(),
      save: jest.fn(),
    };
    const offClient = {
      fetchByBarcode: jest.fn(),
    } as unknown as OpenFoodFactsClient;

    const resolver = createFoodSourceResolver({
      catalog: {findByBarcode: () => catalogProduct},
      foodCache,
      offClient,
      enableUsda: false,
    });

    const result = await resolver.lookupByBarcode(validEan);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.source).toBe('catalog');
      expect(result.value.product?.name).toBe('Nutella');
    }
    expect(foodCache.findByBarcode).not.toHaveBeenCalled();
    expect(offClient.fetchByBarcode).not.toHaveBeenCalled();
  });

  it('uses foodCache before OFF', async () => {
    const cachedDraft = draft('Cached');
    const foodCache = {
      findByBarcode: jest.fn().mockResolvedValue({
        provider: 'off' as const,
        externalId: validEan,
        draft: cachedDraft,
      }),
      save: jest.fn(),
    };
    const offClient = {
      fetchByBarcode: jest.fn(),
    } as unknown as OpenFoodFactsClient;

    const resolver = createFoodSourceResolver({
      catalog: {findByBarcode: () => undefined},
      foodCache,
      offClient,
      enableUsda: false,
    });

    const result = await resolver.lookupByBarcode(validEan);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.source).toBe('foodCache');
    }
    expect(offClient.fetchByBarcode).not.toHaveBeenCalled();
  });

  it('fetches OFF and writes cache on miss', async () => {
    const foodCache = {
      findByBarcode: jest.fn().mockResolvedValue(undefined),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const offClient = {
      fetchByBarcode: jest.fn().mockResolvedValue({
        ok: true,
        status: 1,
        barcode: validEan,
        product: {
          product_name: 'Nutella',
          nutriments: {
            'energy-kcal_100g': 539,
            proteins_100g: 6,
            fat_100g: 31,
            carbohydrates_100g: 57,
            sodium_100g: 0.107,
          },
        },
      }),
    } as unknown as OpenFoodFactsClient;

    const resolver = createFoodSourceResolver({
      catalog: {findByBarcode: () => undefined},
      foodCache,
      offClient,
      enableUsda: false,
    });

    const result = await resolver.lookupByBarcode(validEan);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.source).toBe('off');
      expect(result.value.draft?.name).toBe('Nutella');
    }
    expect(foodCache.save).toHaveBeenCalledWith(
      expect.objectContaining({provider: 'off', barcode: validEan}),
    );
  });

  it('falls back to USDA when OFF has no product', async () => {
    const foodCache = {
      findByBarcode: jest.fn().mockResolvedValue(undefined),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const offClient = {
      fetchByBarcode: jest.fn().mockResolvedValue({
        ok: true,
        status: 0,
        barcode: validEan,
      }),
    } as unknown as OpenFoodFactsClient;
    const usdaClient = {
      searchByQuery: jest.fn().mockResolvedValue({
        ok: true,
        fdcId: '123',
        food: {
          fdcId: 123,
          description: 'Chocolate spread',
          foodNutrients: [{nutrientNumber: '208', amount: 500}],
        },
      }),
      fetchByFdcId: jest.fn(),
    } as unknown as UsdaClient;

    const resolver = createFoodSourceResolver({
      catalog: {findByBarcode: () => undefined},
      foodCache,
      offClient,
      usdaClient,
      enableUsda: true,
    });

    const result = await resolver.lookupByBarcode(validEan);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.source).toBe('usda');
      expect(result.value.draft?.aliases).toContain('Chocolate spread');
    }
    expect(foodCache.save).toHaveBeenCalledWith(
      expect.objectContaining({provider: 'usda'}),
    );
  });

  it('rejects invalid barcode', async () => {
    const resolver = createFoodSourceResolver({
      catalog: {findByBarcode: () => undefined},
      foodCache: {findByBarcode: async () => undefined, save: async () => {}},
      enableUsda: false,
    });
    const result = await resolver.lookupByBarcode('123');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('invalid_barcode');
    }
  });
});
