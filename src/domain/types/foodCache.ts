import {DataProvider, Id} from './common';
import type {ProductDraft} from './product';

export type FoodCacheProvider = Extract<DataProvider, 'off' | 'usda'>;

/**
 * Współdzielony cache odpowiedzi OFF/USDA — docs/03-data-model.md.
 * Id dokumentu: `{provider}_{externalId}`.
 */
export interface FoodCacheEntry {
  id: Id;
  provider: FoodCacheProvider;
  externalId: string;
  barcode?: string;
  /** Zmapowany szkic produktu (bez id użytkownika). */
  draft: ProductDraft;
  fetchedAt: Date;
  schemaVersion: number;
}

export type FoodCacheDraft = Omit<FoodCacheEntry, 'id' | 'schemaVersion'>;

export function foodCacheDocId(
  provider: FoodCacheProvider,
  externalId: string,
): string {
  return `${provider}_${externalId}`;
}
