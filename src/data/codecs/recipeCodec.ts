import {err, ok, Result} from '@/domain/result';
import {normalize} from '@/domain/search/normalize';
import {Recipe, RecipeDraft, SCHEMA_VERSION} from '@/domain/types';

import {DecodeError} from './productCodec';
import {recipeSchema} from './schemas';
import {compact, isRecord, toDate} from './values';

export function decodeRecipe(
  id: string,
  raw: unknown,
): Result<Recipe, DecodeError> {
  if (!isRecord(raw)) {
    return err(`Przepis ${id}: dokument nie jest obiektem.`);
  }

  const cache = isRecord(raw.nutritionCache)
    ? {...raw.nutritionCache, computedAt: toDate(raw.nutritionCache.computedAt)}
    : raw.nutritionCache;

  const parsed = recipeSchema.safeParse({
    ...raw,
    id,
    nutritionCache: cache,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  });

  if (!parsed.success) {
    return err(
      `Przepis ${id}: ${parsed.error.issues[0]?.message ?? 'nieznany błąd'}`,
    );
  }

  return ok(parsed.data);
}

export function encodeRecipeDraft(
  draft: RecipeDraft,
  timestamps: {createdAt?: Date; updatedAt: Date},
): Record<string, unknown> {
  return compact({
    name: draft.name.trim(),
    nameNormalized: normalize(draft.name),
    kind: draft.kind,
    tags: draft.tags.map(tag => tag.trim()).filter(Boolean),
    description: draft.description?.trim() || undefined,
    photos: draft.photos,
    baseRecipeIds: draft.baseRecipeIds,
    ingredients: draft.ingredients,
    equipmentIds: draft.equipmentIds,
    steps: draft.steps,
    notes: draft.notes,
    prepTimeMinutes: draft.prepTimeMinutes,
    defaultServings: draft.defaultServings,
    isFavorite: draft.isFavorite,
    isAlwaysReady: draft.isAlwaysReady,
    nutritionCache: draft.nutritionCache,
    ...(timestamps.createdAt ? {createdAt: timestamps.createdAt} : {}),
    updatedAt: timestamps.updatedAt,
    schemaVersion: SCHEMA_VERSION,
  });
}
