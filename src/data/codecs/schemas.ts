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

export const productDraftSchema = z.object({
  name: z.string().min(1),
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
  allergens: z.array(z.string()).default([]),
  ingredientsText: z.string().optional(),
  notes: z.string().optional(),
  isArchived: z.boolean().default(false),
});

export const productSchema = productDraftSchema.extend({
  id: z.string().min(1),
  nameNormalized: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  schemaVersion: z.number().int().positive(),
});

export const foodCacheEntrySchema = z.object({
  id: z.string().min(1),
  provider: z.enum(['off', 'usda']),
  externalId: z.string().min(1),
  barcode: z.string().optional(),
  draft: productDraftSchema,
  fetchedAt: z.date(),
  schemaVersion: z.number().int().positive(),
});

export const aiRequestLogSchema = z.object({
  id: z.string().min(1),
  useCase: z.enum([
    'substitute',
    'voice_intent',
    'recipe_suggestion',
    'recipe_modification',
  ]),
  model: z.string().min(1),
  promptSummary: z.string(),
  responseSummary: z.string(),
  accepted: z.boolean().optional(),
  tokens: z
    .object({
      input: z.number().int().nonnegative(),
      output: z.number().int().nonnegative(),
    })
    .optional(),
  createdAt: z.date(),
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

export const equipmentSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  nameNormalized: z.string(),
  category: z.enum([
    'heat',
    'cooling',
    'mixing',
    'cutting',
    'baking',
    'measuring',
    'other',
  ]),
  note: z.string().optional(),
  isAvailable: z.boolean().default(true),
  createdAt: z.date(),
  updatedAt: z.date(),
  schemaVersion: z.number().int().positive(),
});

export const recipeNoteSchema = z.object({
  kind: z.enum(['tip', 'suggestion', 'warning']),
  text: z.string().min(1),
});

export const recipeIngredientSchema = z.object({
  id: z.string().min(1),
  productId: z.string().optional(),
  freeText: z.string().optional(),
  quantity: quantitySchema,
  optional: z.boolean().default(false),
  note: z.string().optional(),
});

export const recipeStepSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  description: z.string(),
  notes: z.array(recipeNoteSchema).default([]),
  durationMinutes: z.number().positive().optional(),
  equipmentIds: z.array(z.string()).default([]),
});

export const recipeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  nameNormalized: z.string(),
  kind: z.enum(['complete', 'base', 'addon']),
  tags: z.array(z.string()).default([]),
  description: z.string().optional(),
  photos: z.array(z.string()).default([]),
  baseRecipeIds: z.array(z.string()).default([]),
  ingredients: z.array(recipeIngredientSchema).default([]),
  equipmentIds: z.array(z.string()).default([]),
  steps: z.array(recipeStepSchema).default([]),
  notes: z.array(recipeNoteSchema).default([]),
  prepTimeMinutes: z.number().positive().optional(),
  defaultServings: z.number().positive(),
  isFavorite: z.boolean().default(false),
  isAlwaysReady: z.boolean().default(false),
  nutritionCache: z
    .object({
      perRecipe: nutritionFactsSchema,
      perServing: nutritionFactsSchema,
      coverage: z.number().min(0).max(1),
      inputsHash: z.string(),
      computedAt: z.date(),
    })
    .optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
  schemaVersion: z.number().int().positive(),
});

export const shoppingListItemSchema = z.object({
  id: z.string().min(1),
  productId: z.string().optional(),
  freeText: z.string().optional(),
  quantity: quantitySchema,
  canonical: canonicalQuantitySchema,
  category: productCategorySchema,
  sources: z
    .array(
      z.object({
        kind: z.enum(['meal', 'always_ready', 'manual', 'voice']),
        refId: z.string().optional(),
        label: z.string().optional(),
        quantity: quantitySchema,
      }),
    )
    .default([]),
  isChecked: z.boolean().default(false),
  substitution: z
    .object({
      suggestedName: z.string(),
      acceptedProductId: z.string().optional(),
      aiRequestId: z.string().optional(),
    })
    .optional(),
});

export const shoppingListSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  status: z.enum(['draft', 'shopping', 'done']),
  range: z.object({from: isoDateSchema, to: isoDateSchema}).optional(),
  grouping: z.enum(['by_category', 'by_meal']).default('by_category'),
  items: z.array(shoppingListItemSchema).default([]),
  generatedAt: z.date().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
  schemaVersion: z.number().int().positive(),
});

export const plannedMealEntrySchema = z.object({
  id: z.string().min(1),
  type: z.enum(['recipe', 'product']),
  refId: z.string().min(1),
  servings: z.number().positive().optional(),
  quantity: quantitySchema.optional(),
  fromLeftoverOfMealId: z.string().optional(),
});

export const plannedMealSchema = z.object({
  id: z.string().min(1),
  date: isoDateSchema,
  slotIndex: z.number().int().min(0),
  entries: z.array(plannedMealEntrySchema).default([]),
  status: z.enum(['planned', 'cooked', 'skipped']).default('planned'),
  note: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
  schemaVersion: z.number().int().positive(),
});

const macroRangeSchema = z.object({
  minPct: z.number().min(0).max(100),
  maxPct: z.number().min(0).max(100),
});

export const userSettingsSchema = z.object({
  uid: z.string().min(1),
  sex: z.enum(['male', 'female']).optional(),
  birthDate: isoDateSchema.optional(),
  weightKg: z.number().positive().optional(),
  heightCm: z.number().positive().optional(),
  activityLevel: z
    .enum(['sedentary', 'light', 'moderate', 'active', 'very_active'])
    .optional(),
  balanceRules: z.object({
    protein: macroRangeSchema,
    carbs: macroRangeSchema,
    fat: macroRangeSchema,
    dailyKcalTarget: z.number().positive().optional(),
    perMealKcalTolerancePct: z.number().min(0).max(100).optional(),
  }),
  mealSlots: z
    .array(
      z.object({
        index: z.number().int().min(0),
        nameKey: z.string().min(1),
        customName: z.string().optional(),
        timeOfDay: z
          .string()
          .regex(/^([01]\d|2[0-3]):([0-5]\d)$/)
          .optional(),
      }),
    )
    .default([]),
  shoppingGrouping: z.enum(['by_category', 'by_meal']).default('by_category'),
  controlsSide: z.enum(['left', 'right']).default('right'),
  voiceAssistantEnabled: z.boolean().default(false),
  ttsEnabled: z.boolean().default(false),
  ttsRate: z.number().min(0.5).max(1.5).default(1),
  cookingContinuousListen: z.boolean().default(false),
  updatedAt: z.date(),
  schemaVersion: z.number().int().positive(),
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
