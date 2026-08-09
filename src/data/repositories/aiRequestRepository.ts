import {
  addDoc,
  collection,
  getDocs,
  query,
  where,
} from '@react-native-firebase/firestore';
import {startOfDay} from 'date-fns';

import {AiRequestLogDraft, Id} from '@/domain/types';

import {encodeAiRequestLogDraft} from '../codecs/aiRequestLogCodec';
import {getDb, requireUid} from '../firestore/client';
import {collectionPath} from '../firestore/paths';

function aiRequestsCollection() {
  return collection(getDb(), collectionPath(requireUid(), 'aiRequests'));
}

/** Zapis audytu wywołania AI — docs/03-data-model.md, docs/06-features/09-ai.md. */
export async function writeAiRequestLog(
  draft: AiRequestLogDraft,
): Promise<Id> {
  const reference = await addDoc(
    aiRequestsCollection(),
    encodeAiRequestLogDraft(draft),
  );
  return reference.id;
}

/** Liczba zapytań AI od lokalnego początku dnia (limit dzienny). */
export async function countTodayRequests(now = new Date()): Promise<number> {
  const since = startOfDay(now);
  const snapshot = await getDocs(
    query(aiRequestsCollection(), where('createdAt', '>=', since)),
  );
  return snapshot.size;
}
