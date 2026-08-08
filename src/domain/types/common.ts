/**
 * Typy wspólne dla całej domeny. Źródło prawdy: docs/03-data-model.md.
 * Zmiana kształtu wymaga aktualizacji tamtego dokumentu w tym samym commicie.
 */

export type Id = string;

/** Dzień lokalny użytkownika w formacie 'YYYY-MM-DD'. */
export type IsoDate = string;

export type Unit = 'mg' | 'g' | 'kg' | 'ml' | 'l' | 'piece' | 'package';

export type UnitKind = 'mass' | 'volume' | 'count' | 'package';

/** Jednostki bazowe, w których prowadzimy wszystkie obliczenia. */
export type BaseUnit = 'g' | 'ml' | 'piece';

export interface Quantity {
  amount: number;
  unit: Unit;
}

/** Ilość sprowadzona do jednostki bazowej. */
export interface CanonicalQuantity {
  amount: number;
  unit: BaseUnit;
}

/**
 * Brak wartości to zawsze `undefined`, nigdy `0` — dane z baz zewnętrznych są
 * niekompletne i zero oznaczałoby pewność, której nie mamy.
 */
export interface NutritionFacts {
  kcal?: number;
  protein?: number;
  fat?: number;
  saturatedFat?: number;
  carbs?: number;
  sugars?: number;
  fiber?: number;
  salt?: number;
  sodium?: number;
  micro?: Record<string, number>;
}

export type DataProvider =
  | 'user'
  | 'off'
  | 'usda'
  | 'pzh'
  | 'efsa'
  | 'ai_assisted';

export interface DataSourceRef {
  provider: DataProvider;
  externalId?: string;
  fetchedAt?: Date;
  license?: string;
  confidence?: 'high' | 'medium' | 'low';
}

/** Startowa wersja schematu dokumentów. Migracje: src/data/migrations/. */
export const SCHEMA_VERSION = 1;
