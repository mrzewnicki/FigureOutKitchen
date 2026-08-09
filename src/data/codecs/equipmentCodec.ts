import {err, ok, Result} from '@/domain/result';
import {normalize} from '@/domain/search/normalize';
import {Equipment, EquipmentDraft, SCHEMA_VERSION} from '@/domain/types';

import {DecodeError} from './productCodec';
import {equipmentSchema} from './schemas';
import {compact, isRecord, toDate} from './values';

export function decodeEquipment(
  id: string,
  raw: unknown,
): Result<Equipment, DecodeError> {
  if (!isRecord(raw)) {
    return err(`Sprzęt ${id}: dokument nie jest obiektem.`);
  }

  const parsed = equipmentSchema.safeParse({
    ...raw,
    id,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  });

  if (!parsed.success) {
    return err(
      `Sprzęt ${id}: ${parsed.error.issues[0]?.message ?? 'nieznany błąd'}`,
    );
  }

  return ok(parsed.data);
}

export function encodeEquipmentDraft(
  draft: EquipmentDraft,
  timestamps: {createdAt?: Date; updatedAt: Date},
): Record<string, unknown> {
  return compact({
    name: draft.name.trim(),
    nameNormalized: normalize(draft.name),
    category: draft.category,
    note: draft.note?.trim() || undefined,
    isAvailable: draft.isAvailable,
    ...(timestamps.createdAt ? {createdAt: timestamps.createdAt} : {}),
    updatedAt: timestamps.updatedAt,
    schemaVersion: SCHEMA_VERSION,
  });
}
