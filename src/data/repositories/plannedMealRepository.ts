import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';

import {Id, IsoDate, PlannedMeal, PlannedMealDraft} from '@/domain/types';

import {
  decodePlannedMeal,
  encodePlannedMealDraft,
} from '../codecs/plannedMealCodec';
import {getDb, requireUid} from '../firestore/client';
import {collectionPath, documentPath} from '../firestore/paths';
import {ObserveHandlers, Unsubscribe} from './productRepository';

function mealsCollection() {
  return collection(getDb(), collectionPath(requireUid(), 'plannedMeals'));
}

function mealDocument(id: Id) {
  return doc(getDb(), documentPath(requireUid(), 'plannedMeals', id));
}

/**
 * Pełna kolekcja posortowana jak indeks kalendarza. Na start MVP 2 wystarcza
 * do widoku tygodnia; przy dużym archiwum przejdziemy na zakres dat.
 */
export function observePlannedMeals(
  handlers: ObserveHandlers<PlannedMeal[]>,
): Unsubscribe {
  const mealsQuery = query(
    mealsCollection(),
    orderBy('date', 'asc'),
    orderBy('slotIndex', 'asc'),
  );

  return onSnapshot(
    mealsQuery,
    snapshot => {
      const meals: PlannedMeal[] = [];
      const problems: string[] = [];

      for (const document of snapshot.docs) {
        const decoded = decodePlannedMeal(document.id, document.data());
        if (decoded.ok) {
          meals.push(decoded.value);
        } else {
          problems.push(decoded.error);
        }
      }

      if (problems.length > 0) {
        console.warn('Pominięto uszkodzone posiłki planu:', problems);
      }

      handlers.onChange(meals);
    },
    handlers.onError,
  );
}

/** Zakres domknięty po obu stronach — używany przez widok tygodnia i prognozę. */
export function observePlannedMealsInRange(
  range: {from: IsoDate; to: IsoDate},
  handlers: ObserveHandlers<PlannedMeal[]>,
): Unsubscribe {
  const mealsQuery = query(
    mealsCollection(),
    where('date', '>=', range.from),
    where('date', '<=', range.to),
    orderBy('date', 'asc'),
    orderBy('slotIndex', 'asc'),
  );

  return onSnapshot(
    mealsQuery,
    snapshot => {
      const meals: PlannedMeal[] = [];
      const problems: string[] = [];

      for (const document of snapshot.docs) {
        const decoded = decodePlannedMeal(document.id, document.data());
        if (decoded.ok) {
          meals.push(decoded.value);
        } else {
          problems.push(decoded.error);
        }
      }

      if (problems.length > 0) {
        console.warn('Pominięto uszkodzone posiłki planu:', problems);
      }

      handlers.onChange(meals);
    },
    handlers.onError,
  );
}

export async function createPlannedMeal(
  draft: PlannedMealDraft,
): Promise<Id> {
  const now = new Date();
  const reference = await addDoc(
    mealsCollection(),
    encodePlannedMealDraft(draft, {createdAt: now, updatedAt: now}),
  );
  return reference.id;
}

export async function updatePlannedMeal(
  id: Id,
  draft: PlannedMealDraft,
): Promise<void> {
  await updateDoc(
    mealDocument(id),
    encodePlannedMealDraft(draft, {updatedAt: new Date()}),
  );
}

export async function deletePlannedMeal(id: Id): Promise<void> {
  await deleteDoc(mealDocument(id));
}
