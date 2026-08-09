import {err, ok, Result} from '@/domain/result';
import {SCHEMA_VERSION, ShoppingList, ShoppingListDraft} from '@/domain/types';

import {DecodeError} from './productCodec';
import {shoppingListSchema} from './schemas';
import {compact, isRecord, toDate} from './values';

export function decodeShoppingList(
  id: string,
  raw: unknown,
): Result<ShoppingList, DecodeError> {
  if (!isRecord(raw)) {
    return err(`Lista zakupów ${id}: dokument nie jest obiektem.`);
  }

  const parsed = shoppingListSchema.safeParse({
    ...raw,
    id,
    generatedAt: toDate(raw.generatedAt),
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  });

  if (!parsed.success) {
    return err(
      `Lista zakupów ${id}: ${
        parsed.error.issues[0]?.message ?? 'nieznany błąd'
      }`,
    );
  }

  return ok(parsed.data);
}

export function encodeShoppingListDraft(
  draft: ShoppingListDraft,
  timestamps: {createdAt?: Date; updatedAt: Date},
): Record<string, unknown> {
  return compact({
    name: draft.name.trim(),
    status: draft.status,
    range: draft.range,
    grouping: draft.grouping,
    items: draft.items,
    generatedAt: draft.generatedAt,
    ...(timestamps.createdAt ? {createdAt: timestamps.createdAt} : {}),
    updatedAt: timestamps.updatedAt,
    schemaVersion: SCHEMA_VERSION,
  });
}
