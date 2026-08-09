import {DataSourceRef, Id, NutritionFacts, Unit} from './common';

export type ProductCategory =
  | 'dairy'
  | 'bakery'
  | 'vegetables'
  | 'fruits'
  | 'meat'
  | 'fish'
  | 'eggs'
  | 'grains_pasta'
  | 'legumes'
  | 'nuts_seeds'
  | 'fats_oils'
  | 'spices_herbs'
  | 'sauces_condiments'
  | 'sweets_snacks'
  | 'beverages'
  | 'frozen'
  | 'canned_preserves'
  | 'ready_meals'
  | 'baking'
  | 'other';

/**
 * Kolejność jak w sklepie — używana przy grupowaniu listy zakupów
 * (docs/04-domain-algorithms.md §9) i przy filtrach katalogu.
 */
export const PRODUCT_CATEGORIES: readonly ProductCategory[] = [
  'vegetables',
  'fruits',
  'bakery',
  'dairy',
  'eggs',
  'meat',
  'fish',
  'grains_pasta',
  'legumes',
  'nuts_seeds',
  'fats_oils',
  'spices_herbs',
  'sauces_condiments',
  'canned_preserves',
  'frozen',
  'ready_meals',
  'baking',
  'sweets_snacks',
  'beverages',
  'other',
];

export type NutritionBasis = 'per_100g' | 'per_100ml';

/** Dane pozwalające przeliczać jednostki. Bez nich konwersja zwraca błąd. */
export interface ProductMeasurement {
  /** g/ml — umożliwia przeliczenia masa ⇄ objętość. */
  density?: number;
  /** 1 sztuka = X gramów, np. bułka = 60 g. */
  piece?: {grams: number; label?: string};
  /** 1 opakowanie = X jednostki, np. 1 opak. = 500 g. */
  package?: {amount: number; unit: Unit};
}

export interface Product {
  id: Id;
  name: string;
  /** lowercase bez diakrytyków — do wyszukiwania (docs/04 §11). */
  nameNormalized: string;
  aliases: string[];
  brand?: string;
  category: ProductCategory;
  defaultUnit: Unit;
  measurement: ProductMeasurement;
  nutrition?: NutritionFacts;
  nutritionBasis: NutritionBasis;
  barcodes: string[];
  source: DataSourceRef;
  tags: string[];
  /** Alergeny z etykiety / OFF (`allergens_tags`), bez prefiksu języka. */
  allergens: string[];
  /** Tekst składu (preferujemy PL z OFF). */
  ingredientsText?: string;
  notes?: string;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

/** Dane wprowadzane przez użytkownika przy tworzeniu produktu. */
export type ProductDraft = Omit<
  Product,
  'id' | 'nameNormalized' | 'createdAt' | 'updatedAt' | 'schemaVersion'
>;
