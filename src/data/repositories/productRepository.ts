import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';

import {Id, Product, ProductDraft} from '@/domain/types';

import {decodeProduct, encodeProductDraft} from '../codecs/productCodec';
import {getDb, requireUid} from '../firestore/client';
import {collectionPath, documentPath} from '../firestore/paths';

export interface ObserveHandlers<T> {
  onChange: (value: T) => void;
  onError: (error: unknown) => void;
}

export type Unsubscribe = () => void;

function productsCollection() {
  return collection(getDb(), collectionPath(requireUid(), 'products'));
}

/**
 * Nasłuch zamiast pojedynczego odczytu: Firestore trzyma lokalny cache, więc
 * ekran pokazuje dane od razu po starcie i sam się odświeża po zapisie.
 * Dokumenty niezgodne ze schematem pomijamy i zgłaszamy w logu.
 */
export function observeProducts(
  handlers: ObserveHandlers<Product[]>,
): Unsubscribe {
  const productsQuery = query(
    productsCollection(),
    orderBy('nameNormalized', 'asc'),
  );

  return onSnapshot(
    productsQuery,
    snapshot => {
      const products: Product[] = [];
      const problems: string[] = [];

      for (const document of snapshot.docs) {
        const decoded = decodeProduct(document.id, document.data());
        if (decoded.ok) {
          products.push(decoded.value);
        } else {
          problems.push(decoded.error);
        }
      }

      if (problems.length > 0) {
        console.warn('Pominięto uszkodzone produkty:', problems);
      }

      handlers.onChange(products);
    },
    handlers.onError,
  );
}

export async function createProduct(draft: ProductDraft): Promise<Id> {
  const now = new Date();
  const reference = await addDoc(
    productsCollection(),
    encodeProductDraft(draft, {createdAt: now, updatedAt: now}),
  );
  return reference.id;
}

export async function updateProduct(
  id: Id,
  draft: ProductDraft,
): Promise<void> {
  await updateDoc(
    doc(getDb(), documentPath(requireUid(), 'products', id)),
    encodeProductDraft(draft, {updatedAt: new Date()}),
  );
}

export async function setProductArchived(
  id: Id,
  isArchived: boolean,
): Promise<void> {
  await updateDoc(doc(getDb(), documentPath(requireUid(), 'products', id)), {
    isArchived,
    updatedAt: new Date(),
  });
}

export async function deleteProduct(id: Id): Promise<void> {
  await deleteDoc(doc(getDb(), documentPath(requireUid(), 'products', id)));
}

export async function getProduct(id: Id): Promise<Product | undefined> {
  const snapshot = await getDoc(
    doc(getDb(), documentPath(requireUid(), 'products', id)),
  );
  if (!snapshot.exists()) {
    return undefined;
  }
  const decoded = decodeProduct(snapshot.id, snapshot.data());
  return decoded.ok ? decoded.value : undefined;
}

export async function findProductByBarcode(
  barcode: string,
): Promise<Product | undefined> {
  const snapshot = await getDocs(
    query(
      collection(getDb(), collectionPath(requireUid(), 'products')),
      where('barcodes', 'array-contains', barcode),
    ),
  );
  const first = snapshot.docs[0];
  if (!first) {
    return undefined;
  }
  const decoded = decodeProduct(first.id, first.data());
  return decoded.ok ? decoded.value : undefined;
}
