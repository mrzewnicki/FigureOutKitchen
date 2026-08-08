import {getApp} from '@react-native-firebase/app';
import {getAuth} from '@react-native-firebase/auth';
import {Firestore, getFirestore} from '@react-native-firebase/firestore';

export function getDb(): Firestore {
  return getFirestore(getApp());
}

/**
 * Wszystkie dane leżą pod `users/{uid}`, a reguły bezpieczeństwa dopuszczają
 * wyłącznie właściciela. Brak zalogowanego użytkownika to błąd programisty —
 * ekrany z danymi są dostępne dopiero po logowaniu.
 */
export function requireUid(): string {
  const uid = getAuth(getApp()).currentUser?.uid;
  if (!uid) {
    throw new Error(
      'Brak zalogowanego użytkownika — nie można odczytać ani zapisać danych.',
    );
  }
  return uid;
}
