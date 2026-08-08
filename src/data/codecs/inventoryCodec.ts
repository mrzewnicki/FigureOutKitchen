import {err, ok, Result} from '@/domain/result';
import {
  InventoryItem,
  InventoryTransaction,
  InventoryTransactionDraft,
  SCHEMA_VERSION,
} from '@/domain/types';

import {DecodeError} from './productCodec';
import {inventoryItemSchema, inventoryTransactionSchema} from './schemas';
import {compact, isRecord, toDate} from './values';

export function decodeInventoryItem(
  id: string,
  raw: unknown,
): Result<InventoryItem, DecodeError> {
  if (!isRecord(raw)) {
    return err(`Pozycja spiżarni ${id}: dokument nie jest obiektem.`);
  }

  const parsed = inventoryItemSchema.safeParse({
    ...raw,
    id,
    openedAt: toDate(raw.openedAt),
    addedAt: toDate(raw.addedAt),
    updatedAt: toDate(raw.updatedAt),
  });

  if (!parsed.success) {
    return err(
      `Pozycja spiżarni ${id}: ${parsed.error.issues[0]?.message ?? 'nieznany błąd'}`,
    );
  }

  return ok(parsed.data);
}

export function decodeInventoryTransaction(
  id: string,
  raw: unknown,
): Result<InventoryTransaction, DecodeError> {
  if (!isRecord(raw)) {
    return err(`Wpis historii ${id}: dokument nie jest obiektem.`);
  }

  const parsed = inventoryTransactionSchema.safeParse({
    ...raw,
    id,
    occurredAt: toDate(raw.occurredAt),
    createdAt: toDate(raw.createdAt),
  });

  if (!parsed.success) {
    return err(
      `Wpis historii ${id}: ${parsed.error.issues[0]?.message ?? 'nieznany błąd'}`,
    );
  }

  return ok(parsed.data);
}

export function encodeInventoryItem(
  item: Omit<InventoryItem, 'id' | 'schemaVersion'>,
): Record<string, unknown> {
  return compact({
    productId: item.productId,
    quantity: item.quantity,
    canonical: item.canonical,
    storage: item.storage,
    expiryDate: item.expiryDate,
    openedAt: item.openedAt,
    note: item.note?.trim() || undefined,
    addedAt: item.addedAt,
    updatedAt: item.updatedAt,
    schemaVersion: SCHEMA_VERSION,
  });
}

export function encodeInventoryTransaction(
  draft: InventoryTransactionDraft,
  createdAt: Date,
): Record<string, unknown> {
  return compact({
    productId: draft.productId,
    inventoryItemId: draft.inventoryItemId,
    type: draft.type,
    quantity: draft.quantity,
    canonical: draft.canonical,
    reason: draft.reason,
    occurredAt: draft.occurredAt,
    createdAt,
    schemaVersion: SCHEMA_VERSION,
  });
}
