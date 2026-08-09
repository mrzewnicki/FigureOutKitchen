import {err, ok, Result} from '@/domain/result';
import {PlannedMeal, PlannedMealDraft, SCHEMA_VERSION} from '@/domain/types';

import {DecodeError} from './productCodec';
import {plannedMealSchema} from './schemas';
import {compact, isRecord, toDate} from './values';

export function decodePlannedMeal(
  id: string,
  raw: unknown,
): Result<PlannedMeal, DecodeError> {
  if (!isRecord(raw)) {
    return err(`Posiłek ${id}: dokument nie jest obiektem.`);
  }

  const parsed = plannedMealSchema.safeParse({
    ...raw,
    id,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  });

  if (!parsed.success) {
    return err(
      `Posiłek ${id}: ${parsed.error.issues[0]?.message ?? 'nieznany błąd'}`,
    );
  }

  return ok(parsed.data);
}

export function encodePlannedMealDraft(
  draft: PlannedMealDraft,
  timestamps: {createdAt?: Date; updatedAt: Date},
): Record<string, unknown> {
  return compact({
    date: draft.date,
    slotIndex: draft.slotIndex,
    entries: draft.entries,
    status: draft.status,
    note: draft.note?.trim() || undefined,
    ...(timestamps.createdAt ? {createdAt: timestamps.createdAt} : {}),
    updatedAt: timestamps.updatedAt,
    schemaVersion: SCHEMA_VERSION,
  });
}
