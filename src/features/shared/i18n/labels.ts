import {
  ActivityLevel,
  EquipmentCategory,
  NoteKind,
  ProductCategory,
  RecipeKind,
  Sex,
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

export const EQUIPMENT_CATEGORY_LABEL_KEY = {
  heat: 'equipment.category.heat',
  cooling: 'equipment.category.cooling',
  mixing: 'equipment.category.mixing',
  cutting: 'equipment.category.cutting',
  baking: 'equipment.category.baking',
  measuring: 'equipment.category.measuring',
  other: 'equipment.category.other',
} as const satisfies Record<EquipmentCategory, string>;

/**
 * Domena zna sprzęt startowy przez klucz techniczny (`DEFAULT_EQUIPMENT`),
 * a tłumaczenie dokładamy tutaj — `src/domain` nie zna języka interfejsu.
 */
export const DEFAULT_EQUIPMENT_LABEL_KEY = {
  stove: 'equipment.default.stove',
  oven: 'equipment.default.oven',
  microwave: 'equipment.default.microwave',
  kettle: 'equipment.default.kettle',
  blender: 'equipment.default.blender',
  mixer: 'equipment.default.mixer',
  pots: 'equipment.default.pots',
  pan: 'equipment.default.pan',
  bakingTray: 'equipment.default.bakingTray',
  scale: 'equipment.default.scale',
  fridge: 'equipment.default.fridge',
  freezer: 'equipment.default.freezer',
} as const;

export const RECIPE_KIND_LABEL_KEY = {
  complete: 'recipes.kind.complete',
  base: 'recipes.kind.base',
  addon: 'recipes.kind.addon',
} as const satisfies Record<RecipeKind, string>;

export const NOTE_KIND_LABEL_KEY = {
  tip: 'recipes.noteKind.tip',
  suggestion: 'recipes.noteKind.suggestion',
  warning: 'recipes.noteKind.warning',
} as const satisfies Record<NoteKind, string>;

export const SEX_LABEL_KEY = {
  male: 'settings.sex.male',
  female: 'settings.sex.female',
} as const satisfies Record<Sex, string>;

export const ACTIVITY_LABEL_KEY = {
  sedentary: 'settings.activity.sedentary',
  light: 'settings.activity.light',
  moderate: 'settings.activity.moderate',
  active: 'settings.activity.active',
  very_active: 'settings.activity.very_active',
} as const satisfies Record<ActivityLevel, string>;

export const RECIPE_VALIDATION_LABEL_KEY = {
  name_required: 'recipes.form.error.name_required',
  name_duplicate: 'recipes.form.error.name_duplicate',
  servings_too_low: 'recipes.form.error.servings_too_low',
  ingredient_amount_invalid: 'recipes.form.error.ingredient_amount_invalid',
  step_description_required: 'recipes.form.error.step_description_required',
  composition_cycle: 'recipes.form.error.composition_cycle',
  composition_too_deep: 'recipes.form.error.composition_too_deep',
  base_kind_invalid: 'recipes.form.error.base_kind_invalid',
} as const;

export const CONVERSION_ERROR_LABEL_KEY = {
  negative_amount: 'pantry.conversionError.negativeAmount',
  invalid_amount: 'pantry.conversionError.invalidAmount',
  missing_package_size: 'pantry.conversionError.missingPackageSize',
  invalid_package_definition: 'pantry.conversionError.invalidPackage',
  missing_density: 'pantry.conversionError.missingDensity',
  missing_piece_grams: 'pantry.conversionError.missingPieceGrams',
} as const;
