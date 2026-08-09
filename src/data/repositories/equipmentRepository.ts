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

import {Equipment, EquipmentDraft, Id} from '@/domain/types';

import {
  decodeEquipment,
  encodeEquipmentDraft,
} from '../codecs/equipmentCodec';
import {getDb, requireUid} from '../firestore/client';
import {collectionPath, documentPath} from '../firestore/paths';
import {ObserveHandlers, Unsubscribe} from './productRepository';

function equipmentCollection() {
  return collection(getDb(), collectionPath(requireUid(), 'equipment'));
}

export function observeEquipment(
  handlers: ObserveHandlers<Equipment[]>,
): Unsubscribe {
  const equipmentQuery = query(
    equipmentCollection(),
    orderBy('nameNormalized', 'asc'),
  );

  return onSnapshot(
    equipmentQuery,
    snapshot => {
      const items: Equipment[] = [];
      const problems: string[] = [];

      for (const document of snapshot.docs) {
        const decoded = decodeEquipment(document.id, document.data());
        if (decoded.ok) {
          items.push(decoded.value);
        } else {
          problems.push(decoded.error);
        }
      }

      if (problems.length > 0) {
        console.warn('Pominięto uszkodzony sprzęt:', problems);
      }

      handlers.onChange(items);
    },
    handlers.onError,
  );
}

export async function createEquipment(draft: EquipmentDraft): Promise<Id> {
  const now = new Date();
  const reference = await addDoc(
    equipmentCollection(),
    encodeEquipmentDraft(draft, {createdAt: now, updatedAt: now}),
  );
  return reference.id;
}

/** Zestaw startowy zapisujemy jednym wsadem, żeby lista nie pojawiała się partiami. */
export async function createEquipmentBatch(
  drafts: readonly EquipmentDraft[],
): Promise<void> {
  const now = new Date();
  const batch = writeBatch(getDb());

  for (const draft of drafts) {
    batch.set(
      doc(equipmentCollection()),
      encodeEquipmentDraft(draft, {createdAt: now, updatedAt: now}),
    );
  }

  await batch.commit();
}

export async function updateEquipment(
  id: Id,
  draft: EquipmentDraft,
): Promise<void> {
  await updateDoc(
    doc(getDb(), documentPath(requireUid(), 'equipment', id)),
    encodeEquipmentDraft(draft, {updatedAt: new Date()}),
  );
}

export async function setEquipmentAvailable(
  id: Id,
  isAvailable: boolean,
): Promise<void> {
  await updateDoc(doc(getDb(), documentPath(requireUid(), 'equipment', id)), {
    isAvailable,
    updatedAt: new Date(),
  });
}

export async function deleteEquipment(id: Id): Promise<void> {
  await deleteDoc(doc(getDb(), documentPath(requireUid(), 'equipment', id)));
}
