import {CanonicalQuantity, Id, IsoDate, Quantity} from './common';

export type StorageLocation = 'fridge' | 'freezer' | 'pantry' | 'other';

export const STORAGE_LOCATIONS: readonly StorageLocation[] = [
  'fridge',
  'freezer',
  'pantry',
  'other',
];

/** Jedna partia posiadanego produktu. Ten sam produkt może mieć wiele partii. */
export interface InventoryItem {
  id: Id;
  productId: Id;
  /** Tak, jak wpisał użytkownik — zachowujemy do wyświetlenia. */
  quantity: Quantity;
  /** Wyliczone przy zapisie, do agregacji i porównań. */
  canonical: CanonicalQuantity;
  storage?: StorageLocation;
  expiryDate?: IsoDate;
  openedAt?: Date;
  note?: string;
  addedAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

export type InventoryItemDraft = Omit<
  InventoryItem,
  'id' | 'canonical' | 'addedAt' | 'updatedAt' | 'schemaVersion'
>;

export type TransactionType =
  | 'ADD'
  | 'PURCHASE'
  | 'CONSUME'
  | 'DISCARD'
  | 'ADJUST';

export type TransactionReasonKind =
  | 'manual'
  | 'voice'
  | 'recipe'
  | 'meal'
  | 'shopping'
  | 'expiry';

export interface TransactionReason {
  kind: TransactionReasonKind;
  refId?: Id;
}

/**
 * Historia jest append-only. Korekty zapisujemy jako `ADJUST`, nigdy nie
 * edytujemy istniejących wpisów (docs/03-data-model.md).
 */
export interface InventoryTransaction {
  id: Id;
  productId: Id;
  inventoryItemId?: Id;
  type: TransactionType;
  quantity: Quantity;
  /** Dodatnia dla ADD/PURCHASE, ujemna dla CONSUME/DISCARD. */
  canonical: CanonicalQuantity;
  reason?: TransactionReason;
  occurredAt: Date;
  createdAt: Date;
  schemaVersion: number;
}

export type InventoryTransactionDraft = Omit<
  InventoryTransaction,
  'id' | 'createdAt' | 'schemaVersion'
>;
