import {
  ProductCategory,
  StorageLocation,
  TransactionType,
  Unit,
} from '@/domain/types';

/**
 * Klucze i18n dla wartości wyliczeniowych. Mapy zamiast składania kluczy
 * z tekstu, bo `t()` jest typowane na podstawie `pl.json` — dynamiczny klucz
 * przechodziłby niezauważony aż do braku tłumaczenia na ekranie.
 */

export const UNIT_LABEL_KEY = {
  mg: 'common.unit.mg',
  g: 'common.unit.g',
  kg: 'common.unit.kg',
  ml: 'common.unit.ml',
  l: 'common.unit.l',
  piece: 'common.unit.piece',
  package: 'common.unit.package',
} as const satisfies Record<Unit, string>;

export const CATEGORY_LABEL_KEY = {
  dairy: 'products.category.dairy',
  bakery: 'products.category.bakery',
  vegetables: 'products.category.vegetables',
  fruits: 'products.category.fruits',
  meat: 'products.category.meat',
  fish: 'products.category.fish',
  eggs: 'products.category.eggs',
  grains_pasta: 'products.category.grains_pasta',
  legumes: 'products.category.legumes',
  nuts_seeds: 'products.category.nuts_seeds',
  fats_oils: 'products.category.fats_oils',
  spices_herbs: 'products.category.spices_herbs',
  sauces_condiments: 'products.category.sauces_condiments',
  sweets_snacks: 'products.category.sweets_snacks',
  beverages: 'products.category.beverages',
  frozen: 'products.category.frozen',
  canned_preserves: 'products.category.canned_preserves',
  ready_meals: 'products.category.ready_meals',
  baking: 'products.category.baking',
  other: 'products.category.other',
} as const satisfies Record<ProductCategory, string>;

export const STORAGE_LABEL_KEY = {
  fridge: 'pantry.storage.fridge',
  freezer: 'pantry.storage.freezer',
  pantry: 'pantry.storage.pantry',
  other: 'pantry.storage.other',
} as const satisfies Record<StorageLocation, string>;

export const TRANSACTION_LABEL_KEY = {
  ADD: 'pantry.transaction.add',
  PURCHASE: 'pantry.transaction.purchase',
  CONSUME: 'pantry.transaction.consume',
  DISCARD: 'pantry.transaction.discard',
  ADJUST: 'pantry.transaction.adjust',
} as const satisfies Record<TransactionType, string>;

export const CONVERSION_ERROR_LABEL_KEY = {
  negative_amount: 'pantry.conversionError.negativeAmount',
  invalid_amount: 'pantry.conversionError.invalidAmount',
  missing_package_size: 'pantry.conversionError.missingPackageSize',
  invalid_package_definition: 'pantry.conversionError.invalidPackage',
  missing_density: 'pantry.conversionError.missingDensity',
  missing_piece_grams: 'pantry.conversionError.missingPieceGrams',
} as const;
