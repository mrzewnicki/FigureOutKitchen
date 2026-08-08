import {
  collection,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';

import {ConsumptionPlan} from '@/domain/inventory/consume';
import {expressRemaining} from '@/domain/inventory/stock';
import {
  BaseUnit,
  Id,
  InventoryItem,
  InventoryTransaction,
  InventoryTransactionDraft,
  IsoDate,
  ProductMeasurement,
  Quantity,
  SCHEMA_VERSION,
  StorageLocation,
  TransactionReason,
  TransactionType,
} from '@/domain/types';
import {QUANTITY_EPSILON} from '@/domain/units/constants';

import {
  decodeInventoryItem,
  decodeInventoryTransaction,
  encodeInventoryItem,
  encodeInventoryTransaction,
} from '../codecs/inventoryCodec';
import {getDb, requireUid} from '../firestore/client';
import {collectionPath, documentPath} from '../firestore/paths';
import {ObserveHandlers, Unsubscribe} from './productRepository';

function itemsCollection(uid: string) {
  return collection(getDb(), collectionPath(uid, 'inventoryItems'));
}

function transactionsCollection(uid: string) {
  return collection(getDb(), collectionPath(uid, 'inventoryTransactions'));
}

export function observeInventoryItems(
  handlers: ObserveHandlers<InventoryItem[]>,
): Unsubscribe {
  const uid = requireUid();

  return onSnapshot(
    itemsCollection(uid),
    snapshot => {
      const items: InventoryItem[] = [];
      const problems: string[] = [];

      for (const document of snapshot.docs) {
        const decoded = decodeInventoryItem(document.id, document.data());
        if (decoded.ok) {
          items.push(decoded.value);
        } else {
          problems.push(decoded.error);
        }
      }

      if (problems.length > 0) {
        console.warn('Pominięto uszkodzone pozycje spiżarni:', problems);
      }

      handlers.onChange(items);
    },
    handlers.onError,
  );
}

export function observeProductHistory(
  productId: Id,
  handlers: ObserveHandlers<InventoryTransaction[]>,
): Unsubscribe {
  const uid = requireUid();
  const historyQuery = query(
    transactionsCollection(uid),
    where('productId', '==', productId),
    orderBy('occurredAt', 'desc'),
  );

  return onSnapshot(
    historyQuery,
    snapshot => {
      const transactions: InventoryTransaction[] = [];
      for (const document of snapshot.docs) {
        const decoded = decodeInventoryTransaction(
          document.id,
          document.data(),
        );
        if (decoded.ok) {
          transactions.push(decoded.value);
        }
      }
      handlers.onChange(transactions);
    },
    handlers.onError,
  );
}

export interface AddInventoryItemInput {
  productId: Id;
  quantity: Quantity;
  canonical: {amount: number; unit: BaseUnit};
  storage?: StorageLocation;
  expiryDate?: IsoDate;
  note?: string;
  transactionType: Extract<TransactionType, 'ADD' | 'PURCHASE'>;
  reason?: TransactionReason;
}

/**
 * Partia i wpis historii powstają w jednym zapisie wsadowym. Rozdzielenie
 * groziłoby stanem, w którym produkt jest w spiżarni bez śladu w historii albo
 * odwrotnie — a historia jest jedynym źródłem prawdy o tym, co się działo.
 */
export async function addInventoryItem(
  input: AddInventoryItemInput,
): Promise<Id> {
  const uid = requireUid();
  const database = getDb();
  const now = new Date();

  const itemReference = doc(itemsCollection(uid));
  const transactionReference = doc(transactionsCollection(uid));

  const batch = writeBatch(database);

  batch.set(
    itemReference,
    encodeInventoryItem({
      productId: input.productId,
      quantity: input.quantity,
      canonical: input.canonical,
      storage: input.storage,
      expiryDate: input.expiryDate,
      note: input.note,
      addedAt: now,
      updatedAt: now,
    }),
  );

  batch.set(
    transactionReference,
    encodeInventoryTransaction(
      {
        productId: input.productId,
        inventoryItemId: itemReference.id,
        type: input.transactionType,
        quantity: input.quantity,
        canonical: input.canonical,
        reason: input.reason,
        occurredAt: now,
      },
      now,
    ),
  );

  await batch.commit();
  return itemReference.id;
}

export interface ApplyConsumptionInput {
  plan: ConsumptionPlan;
  batches: readonly InventoryItem[];
  measurement?: ProductMeasurement;
  type: Extract<TransactionType, 'CONSUME' | 'DISCARD'>;
  reason?: TransactionReason;
}

/**
 * Wykonuje plan zużycia: zmniejsza partie, usuwa wyczerpane i dopisuje historię.
 * Wszystko w jednym wsadzie, żeby stan i historia nie mogły się rozjechać.
 */
export async function applyConsumption(
  input: ApplyConsumptionInput,
): Promise<void> {
  const uid = requireUid();
  const database = getDb();
  const now = new Date();
  const batch = writeBatch(database);

  const batchesById = new Map(input.batches.map(item => [item.id, item]));

  for (const entry of input.plan.entries) {
    const itemReference = doc(
      database,
      documentPath(uid, 'inventoryItems', entry.inventoryItemId),
    );

    if (entry.isDepleted) {
      batch.delete(itemReference);
    } else {
      const original = batchesById.get(entry.inventoryItemId);
      const remainingCanonical = {
        amount: entry.remainingCanonical,
        unit: input.plan.baseUnit,
      };

      batch.update(itemReference, {
        canonical: remainingCanonical,
        quantity: original
          ? expressRemaining(
              original.quantity,
              remainingCanonical,
              input.measurement,
            )
          : remainingCanonical,
        updatedAt: now,
      });
    }

    const transactionDraft: InventoryTransactionDraft = {
      productId: input.plan.productId,
      inventoryItemId: entry.inventoryItemId,
      type: input.type,
      quantity: {amount: entry.takenCanonical, unit: input.plan.baseUnit},
      canonical: {amount: -entry.takenCanonical, unit: input.plan.baseUnit},
      reason: input.reason,
      occurredAt: now,
    };

    batch.set(
      doc(transactionsCollection(uid)),
      encodeInventoryTransaction(transactionDraft, now),
    );
  }

  await batch.commit();
}

export interface UpdateInventoryItemInput {
  item: InventoryItem;
  quantity: Quantity;
  canonical: {amount: number; unit: BaseUnit};
  storage?: StorageLocation;
  expiryDate?: IsoDate;
  note?: string;
}

/**
 * Edycja partii razem z korektą stanu. Wpis `ADJUST` powstaje tylko wtedy, gdy
 * faktycznie zmieniła się ilość — poprawa literówki w notatce nie jest zdarzeniem
 * magazynowym i nie ma po co zaśmiecać historii.
 *
 * Pola wyczyszczone przez użytkownika usuwamy z dokumentu (`deleteField`),
 * bo model traktuje brak wartości jako `undefined`, a nie jako puste pole.
 */
export async function updateInventoryItem(
  input: UpdateInventoryItemInput,
): Promise<void> {
  const uid = requireUid();
  const database = getDb();
  const now = new Date();
  const batch = writeBatch(database);

  const itemReference = doc(
    database,
    documentPath(uid, 'inventoryItems', input.item.id),
  );

  const trimmedNote = input.note?.trim();

  batch.update(itemReference, {
    quantity: input.quantity,
    canonical: input.canonical,
    storage: input.storage ?? deleteField(),
    expiryDate: input.expiryDate ?? deleteField(),
    note: trimmedNote && trimmedNote.length > 0 ? trimmedNote : deleteField(),
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
  });

  const difference = quantityDifference(input);

  if (difference !== undefined) {
    batch.set(
      doc(transactionsCollection(uid)),
      encodeInventoryTransaction(
        {
          productId: input.item.productId,
          inventoryItemId: input.item.id,
          type: 'ADJUST',
          quantity: input.quantity,
          canonical: {amount: difference, unit: input.canonical.unit},
          reason: {kind: 'manual'},
          occurredAt: now,
        },
        now,
      ),
    );
  }

  await batch.commit();
}

/**
 * Różnica stanu w jednostce docelowej albo `undefined`, gdy ilość się nie
 * zmieniła. Przy zmianie rodzaju jednostki (gramy → mililitry) porównanie nie
 * ma sensu, więc traktujemy to jako pełną korektę „z zera".
 */
function quantityDifference(input: UpdateInventoryItemInput): number | undefined {
  if (input.item.canonical.unit !== input.canonical.unit) {
    return input.canonical.amount;
  }

  const difference = input.canonical.amount - input.item.canonical.amount;
  return Math.abs(difference) < QUANTITY_EPSILON ? undefined : difference;
}

export async function deleteInventoryItem(item: InventoryItem): Promise<void> {
  const uid = requireUid();
  const database = getDb();
  const now = new Date();
  const batch = writeBatch(database);

  batch.delete(doc(database, documentPath(uid, 'inventoryItems', item.id)));

  batch.set(
    doc(transactionsCollection(uid)),
    encodeInventoryTransaction(
      {
        productId: item.productId,
        inventoryItemId: item.id,
        type: 'DISCARD',
        quantity: item.quantity,
        canonical: {
          amount: -item.canonical.amount,
          unit: item.canonical.unit,
        },
        reason: {kind: 'manual'},
        occurredAt: now,
      },
      now,
    ),
  );

  await batch.commit();
}
