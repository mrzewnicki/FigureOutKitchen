import {err, ok, Result} from '@/domain/result';
import {
  FoodCacheDraft,
  FoodCacheEntry,
  SCHEMA_VERSION,
} from '@/domain/types';

import {foodCacheEntrySchema} from './schemas';
import {compact, isRecord, toDate} from './values';

export function decodeFoodCacheEntry(
  id: string,
  raw: unknown,
): Result<FoodCacheEntry, string> {
  if (!isRecord(raw)) {
    return err(`foodCache ${id}: nie jest obiektem.`);
  }

  const source = isRecord(raw.draft) && isRecord(raw.draft.source)
    ? {
        ...raw.draft,
        source: {
          ...raw.draft.source,
          fetchedAt: toDate(raw.draft.source.fetchedAt),
        },
      }
    : raw.draft;

  const parsed = foodCacheEntrySchema.safeParse({
    ...raw,
    id,
    draft: source,
    fetchedAt: toDate(raw.fetchedAt),
  });

  if (!parsed.success) {
    return err(
      `foodCache ${id}: ${parsed.error.issues[0]?.message ?? 'błąd'}`,
    );
  }

  return ok(parsed.data);
}

export function encodeFoodCacheDraft(
  draft: FoodCacheDraft,
): Record<string, unknown> {
  return compact({
    provider: draft.provider,
    externalId: draft.externalId,
    barcode: draft.barcode,
    draft: {
      ...draft.draft,
      source: {
        ...draft.draft.source,
        fetchedAt: draft.draft.source.fetchedAt ?? draft.fetchedAt,
      },
    },
    fetchedAt: draft.fetchedAt,
    schemaVersion: SCHEMA_VERSION,
  });
}
