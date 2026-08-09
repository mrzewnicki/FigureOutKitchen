import * as Keychain from 'react-native-keychain';

/**
 * Cienka warstwa nad Keychain/Keystore. Trzymamy tu wyłącznie dane, które nie
 * mogą wylądować w zwykłym magazynie: hash PIN, znacznik odblokowanej sesji
 * i licznik nieudanych prób (żeby restart aplikacji nie kasował blokady).
 */

const SERVICE_PREFIX = 'pl.mypantry.app';

export type SecureKey = 'pinSession' | 'pinAttempts' | 'pinHash';

function serviceFor(key: SecureKey): string {
  return `${SERVICE_PREFIX}.${key}`;
}

export async function readSecureJson<T>(key: SecureKey): Promise<T | null> {
  try {
    const result = await Keychain.getGenericPassword({service: serviceFor(key)});
    if (!result) {
      return null;
    }
    return JSON.parse(result.password) as T;
  } catch {
    return null;
  }
}

export async function writeSecureJson(
  key: SecureKey,
  value: unknown,
): Promise<void> {
  await Keychain.setGenericPassword(key, JSON.stringify(value), {
    service: serviceFor(key),
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function clearSecure(key: SecureKey): Promise<void> {
  try {
    await Keychain.resetGenericPassword({service: serviceFor(key)});
  } catch {
    // Brak wpisu do usunięcia nie jest błędem.
  }
}
