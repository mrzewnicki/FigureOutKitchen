import {err, ok, Result} from '@/domain/result';
import {
  defaultUserSettingsDraft,
  SCHEMA_VERSION,
  UserSettings,
  UserSettingsDraft,
} from '@/domain/types';

import {DecodeError} from './productCodec';
import {userSettingsSchema} from './schemas';
import {compact, isRecord, toDate} from './values';

/**
 * Dokument `users/{uid}` powstaje dopiero przy pierwszym zapisie ustawień,
 * dlatego brak dokumentu nie jest błędem — zwracamy wartości domyślne.
 */
export function decodeUserSettings(
  uid: string,
  raw: unknown,
): Result<UserSettings, DecodeError> {
  const defaults = defaultUserSettingsDraft();

  if (raw === undefined || raw === null) {
    return ok({
      uid,
      ...defaults,
      updatedAt: new Date(0),
      schemaVersion: SCHEMA_VERSION,
    });
  }

  if (!isRecord(raw)) {
    return err(`Ustawienia ${uid}: dokument nie jest obiektem.`);
  }

  const parsed = userSettingsSchema.safeParse({
    balanceRules: defaults.balanceRules,
    mealSlots: defaults.mealSlots,
    shoppingGrouping: defaults.shoppingGrouping,
    controlsSide: defaults.controlsSide,
    voiceAssistantEnabled: defaults.voiceAssistantEnabled,
    ttsEnabled: defaults.ttsEnabled,
    ttsRate: defaults.ttsRate,
    cookingContinuousListen: defaults.cookingContinuousListen,
    schemaVersion: SCHEMA_VERSION,
    ...raw,
    uid,
    updatedAt: toDate(raw.updatedAt) ?? new Date(0),
  });

  if (!parsed.success) {
    return err(
      `Ustawienia ${uid}: ${parsed.error.issues[0]?.message ?? 'nieznany błąd'}`,
    );
  }

  return ok(parsed.data);
}

export function encodeUserSettingsDraft(
  draft: UserSettingsDraft,
  updatedAt: Date,
): Record<string, unknown> {
  return compact({
    sex: draft.sex,
    birthDate: draft.birthDate,
    weightKg: draft.weightKg,
    heightCm: draft.heightCm,
    activityLevel: draft.activityLevel,
    balanceRules: draft.balanceRules,
    mealSlots: draft.mealSlots,
    shoppingGrouping: draft.shoppingGrouping,
    controlsSide: draft.controlsSide,
    voiceAssistantEnabled: draft.voiceAssistantEnabled,
    ttsEnabled: draft.ttsEnabled,
    ttsRate: draft.ttsRate,
    cookingContinuousListen: draft.cookingContinuousListen,
    updatedAt,
    schemaVersion: SCHEMA_VERSION,
  });
}
