import {z} from 'zod';

/**
 * Schematy walidujące dokumenty po zamianie znaczników czasu na `Date`.
 * Kształt jest odbiciem docs/03-data-model.md — rozjazd między tym plikiem
 * a dokumentem jest błędem.
 */

export const unitSchema = z.enum([
  'mg',
  'g',
  'kg',
  'ml',
  'l',
  'piece',
  'package',
]);

export const baseUnitSchema = z.enum(['g', 'ml', 'piece']);

export const quantitySchema = z.object({
  amount: z.number().finite(),
  unit: unitSchema,
});

export const canonicalQuantitySchema = z.object({
  amount: z.number().finite(),
  unit: baseUnitSchema,
});

export const nutritionFactsSchema = z.object({
  kcal: z.number().nonnegative().optional(),
  protein: z.number().nonnegative().optional(),
  fat: z.number().nonnegative().optional(),
  saturatedFat: z.number().nonnegative().optional(),
  carbs: z.number().nonnegative().optional(),
  sugars: z.number().nonnegative().optional(),
  fiber: z.number().nonnegative().optional(),
  salt: z.number().nonnegative().optional(),
  sodium: z.number().nonnegative().optional(),
  micro: z.record(z.string(), z.number()).optional(),
});

export const productCategorySchema = z.enum([
  'dairy',
  'bakery',
  'vegetables',
  'fruits',
  'meat',
  'fish',
  'eggs',
  'grains_pasta',
  'legumes',
  'nuts_seeds',
  'fats_oils',
  'spices_herbs',
  'sauces_condiments',
  'sweets_snacks',
  'beverages',
  'frozen',
  'canned_preserves',
  'ready_meals',
  'baking',
  'other',
]);

export const dataSourceRefSchema = z.object({
  provider: z.enum(['user', 'off', 'usda', 'pzh', 'efsa', 'ai_assisted']),
  externalId: z.string().optional(),
  fetchedAt: z.date().optional(),
  license: z.string().optional(),
  confidence: z.enum(['high', 'medium', 'low']).optional(),
});

export const productMeasurementSchema = z.object({
  density: z.number().positive().optional(),
  piece: z
    .object({grams: z.number().positive(), label: z.string().optional()})
    .optional(),
  package: z
    .object({amount: z.number().positive(), unit: unitSchema})
    .optional(),
});

export const productSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  nameNormalized: z.string(),
  aliases: z.array(z.string()).default([]),
  brand: z.string().optional(),
  category: productCategorySchema,
  defaultUnit: unitSchema,
  measurement: productMeasurementSchema.default({}),
  nutrition: nutritionFactsSchema.optional(),
  nutritionBasis: z.enum(['per_100g', 'per_100ml']),
  barcodes: z.array(z.string()).default([]),
  source: dataSourceRefSchema,
  tags: z.array(z.string()).default([]),
  notes: z.string().optional(),
  isArchived: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
  schemaVersion: z.number().int().positive(),
});

export const storageLocationSchema = z.enum([
  'fridge',
  'freezer',
  'pantry',
  'other',
]);

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const inventoryItemSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  quantity: quantitySchema,
  canonical: canonicalQuantitySchema,
  storage: storageLocationSchema.optional(),
  expiryDate: isoDateSchema.optional(),
  openedAt: z.date().optional(),
  note: z.string().optional(),
  addedAt: z.date(),
  updatedAt: z.date(),
  schemaVersion: z.number().int().positive(),
});

export const transactionReasonSchema = z.object({
  kind: z.enum(['manual', 'voice', 'recipe', 'meal', 'shopping', 'expiry']),
  refId: z.string().optional(),
});

export const inventoryTransactionSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  inventoryItemId: z.string().optional(),
  type: z.enum(['ADD', 'PURCHASE', 'CONSUME', 'DISCARD', 'ADJUST']),
  quantity: quantitySchema,
  canonical: canonicalQuantitySchema,
  reason: transactionReasonSchema.optional(),
  occurredAt: z.date(),
  createdAt: z.date(),
  schemaVersion: z.number().int().positive(),
});
