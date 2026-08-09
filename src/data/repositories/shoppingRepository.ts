import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  writeBatch,
} from '@react-native-firebase/firestore';

import {
  Id,
  InventoryItem,
  SCHEMA_VERSION,
  ShoppingList,
  ShoppingListDraft,
  ShoppingListItem,
} from '@/domain/types';

import {encodeInventoryItem, encodeInventoryTransaction} from '../codecs/inventoryCodec';
import {
  decodeShoppingList,
  encodeShoppingListDraft,
} from '../codecs/shoppingCodec';
import {compact} from '../codecs/values';
import {getDb, requireUid} from '../firestore/client';
import {collectionPath, documentPath} from '../firestore/paths';
import {ObserveHandlers, Unsubscribe} from './productRepository';

function listsCollection() {
  return collection(getDb(), collectionPath(requireUid(), 'shoppingLists'));
}

function listDocument(id: Id) {
  return doc(getDb(), documentPath(requireUid(), 'shoppingLists', id));
}

export function observeShoppingLists(
  handlers: ObserveHandlers<ShoppingList[]>,
): Unsubscribe {
  const listsQuery = query(listsCollection(), orderBy('createdAt', 'desc'));

  return onSnapshot(
    listsQuery,
    snapshot => {
      const lists: ShoppingList[] = [];
      const problems: string[] = [];

      for (const document of snapshot.docs) {
        const decoded = decodeShoppingList(document.id, document.data());
        if (decoded.ok) {
          lists.push(decoded.value);
        } else {
          problems.push(decoded.error);
        }
      }

      if (problems.length > 0) {
        console.warn('Pominięto uszkodzone listy zakupów:', problems);
      }

      handlers.onChange(lists);
    },
    handlers.onError,
  );
}

export async function createShoppingList(
  draft: ShoppingListDraft,
): Promise<Id> {
  const now = new Date();
  const reference = await addDoc(
    listsCollection(),
    encodeShoppingListDraft(draft, {createdAt: now, updatedAt: now}),
  );
  return reference.id;
}

export async function updateShoppingList(
  id: Id,
  draft: ShoppingListDraft,
): Promise<void> {
  await updateDoc(
    listDocument(id),
    encodeShoppingListDraft(draft, {updatedAt: new Date()}),
  );
}

export async function setShoppingListItems(
  id: Id,
  items: readonly ShoppingListItem[],
): Promise<void> {
  await updateDoc(listDocument(id), {
    items: compact([...items]),
    updatedAt: new Date(),
  });
}

export async function deleteShoppingList(id: Id): Promise<void> {
  await deleteDoc(listDocument(id));
}

export interface PurchasedEntry {
  item: ShoppingListItem;
  /** Ilość faktycznie kupiona — w sklepie bierze się inne opakowanie. */
  quantity: InventoryItem['quantity'];
  canonical: InventoryItem['canonical'];
  productId: Id;
  expiryDate?: InventoryItem['expiryDate'];
  storage?: InventoryItem['storage'];
}

/**
 * Zakończenie zakupów: kupione pozycje stają się partiami w spiżarni
 * z transakcją `PURCHASE`, a lista dostaje status `done`. Wszystko w jednym
 * wsadzie, żeby nie powstał stan „lista zamknięta, ale spiżarnia bez towaru".
 */
export async function finishShopping(input: {
  listId: Id;
  purchased: readonly PurchasedEntry[];
  remainingItems: readonly ShoppingListItem[];
}): Promise<void> {
  const uid = requireUid();
  const database = getDb();
  const now = new Date();
  const batch = writeBatch(database);

  const itemsCollection = collection(
    database,
    collectionPath(uid, 'inventoryItems'),
  );
  const transactionsCollection = collection(
    database,
    collectionPath(uid, 'inventoryTransactions'),
  );

  for (const entry of input.purchased) {
    const itemReference = doc(itemsCollection);

    batch.set(
      itemReference,
      encodeInventoryItem({
        productId: entry.productId,
        quantity: entry.quantity,
        canonical: entry.canonical,
        storage: entry.storage,
        expiryDate: entry.expiryDate,
        addedAt: now,
        updatedAt: now,
      }),
    );

    batch.set(
      doc(transactionsCollection),
      encodeInventoryTransaction(
        {
          productId: entry.productId,
          inventoryItemId: itemReference.id,
          type: 'PURCHASE',
          quantity: entry.quantity,
          canonical: entry.canonical,
          reason: {kind: 'shopping', refId: input.listId},
          occurredAt: now,
        },
        now,
      ),
    );
  }

  batch.update(doc(database, documentPath(uid, 'shoppingLists', input.listId)), {
    items: compact([...input.remainingItems]),
    status: 'done',
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
  });

  await batch.commit();
}
