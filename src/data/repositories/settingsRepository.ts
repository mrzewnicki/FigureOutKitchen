import {doc, onSnapshot, setDoc} from '@react-native-firebase/firestore';

import {UserSettings, UserSettingsDraft} from '@/domain/types';

import {
  decodeUserSettings,
  encodeUserSettingsDraft,
} from '../codecs/settingsCodec';
import {getDb, requireUid} from '../firestore/client';
import {userPath} from '../firestore/paths';
import {ObserveHandlers, Unsubscribe} from './productRepository';

function settingsDocument() {
  return doc(getDb(), userPath(requireUid()));
}

export function observeUserSettings(
  handlers: ObserveHandlers<UserSettings>,
): Unsubscribe {
  const uid = requireUid();

  return onSnapshot(
    settingsDocument(),
    snapshot => {
      const decoded = decodeUserSettings(
        uid,
        snapshot.exists() ? snapshot.data() : undefined,
      );

      if (decoded.ok) {
        handlers.onChange(decoded.value);
      } else {
        handlers.onError(decoded.error);
      }
    },
    handlers.onError,
  );
}

/**
 * `merge: true`, bo dokument użytkownika jest korzeniem drzewa danych i mógł
 * powstać wcześniej — nadpisanie go w całości skasowałoby pola, których ten
 * ekran nie zna.
 */
export async function saveUserSettings(
  draft: UserSettingsDraft,
): Promise<void> {
  await setDoc(
    settingsDocument(),
    encodeUserSettingsDraft(draft, new Date()),
    {merge: true},
  );
}
