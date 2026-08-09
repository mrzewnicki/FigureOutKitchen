import {Id, Product, ProductDraft} from '@/domain/types';

export type FoodLookupSource =
  | 'catalog'
  | 'foodCache'
  | 'off'
  | 'usda'
  | 'none';

export type FoodLookupErrorCode =
  | 'invalid_barcode'
  | 'not_found'
  | 'network'
  | 'timeout'
  | 'unauthorized'
  | 'parse';

export interface FoodLookupError {
  code: FoodLookupErrorCode;
  message: string;
}

export interface ResolvedFoodProduct {
  source: FoodLookupSource;
  /** Istniejący produkt z katalogu użytkownika. */
  product?: Product;
  /** Szkic do utworzenia / uzupełnienia katalogu. */
  draft?: ProductDraft;
  /** Identyfikator zewnętrzny (kod OFF / fdcId). */
  externalId?: string;
}

export interface FoodLookupSuccess {
  ok: true;
  value: ResolvedFoodProduct;
}

export interface FoodLookupFailure {
  ok: false;
  error: FoodLookupError;
}

export type FoodLookupResult = FoodLookupSuccess | FoodLookupFailure;

export interface CatalogLookup {
  findByBarcode: (barcode: string) => Product | undefined;
  findById?: (id: Id) => Product | undefined;
}
