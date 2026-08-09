import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from '@react-native-firebase/firestore';

import {
  FoodCacheDraft,
  FoodCacheEntry,
  FoodCacheProvider,
  foodCacheDocId,
} from '@/domain/types';

import {
  decodeFoodCacheEntry,
  encodeFoodCacheDraft,
} from '../codecs/foodCacheCodec';
import {getDb} from '../firestore/client';

function foodCacheCollection() {
  return collection(getDb(), 'foodCache');
}

export async function getFoodCacheEntry(
  provider: FoodCacheProvider,
  externalId: string,
): Promise<FoodCacheEntry | undefined> {
  const id = foodCacheDocId(provider, externalId);
  const snapshot = await getDoc(doc(getDb(), `foodCache/${id}`));
  if (!snapshot.exists()) {
    return undefined;
  }
  const decoded = decodeFoodCacheEntry(id, snapshot.data());
  return decoded.ok ? decoded.value : undefined;
}

export async function findFoodCacheByBarcode(
  barcode: string,
): Promise<FoodCacheEntry | undefined> {
  const snapshot = await getDocs(
    query(foodCacheCollection(), where('barcode', '==', barcode)),
  );
  const first = snapshot.docs[0];
  if (!first) {
    return undefined;
  }
  const decoded = decodeFoodCacheEntry(first.id, first.data());
  return decoded.ok ? decoded.value : undefined;
}

export async function saveFoodCacheEntry(
  draft: FoodCacheDraft,
): Promise<string> {
  const id = foodCacheDocId(draft.provider, draft.externalId);
  await setDoc(doc(getDb(), `foodCache/${id}`), encodeFoodCacheDraft(draft), {
    merge: true,
  });
  return id;
}
