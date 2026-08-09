import {create} from 'zustand';

import {
  observeUserSettings,
  saveUserSettings,
} from '@/data/repositories/settingsRepository';
import {
  defaultUserSettingsDraft,
  SCHEMA_VERSION,
  UserSettings,
  UserSettingsDraft,
} from '@/domain/types';
import {DataStatus} from '@/features/products/store/useProductsStore';

interface SettingsState {
  settings: UserSettings;
  status: DataStatus;
  hasError: boolean;
  subscribe: () => () => void;
  save: (draft: UserSettingsDraft) => Promise<boolean>;
}

/**
 * Ustawienia mają wartości domyślne od pierwszego renderu — reguły bilansu są
 * potrzebne przepisom i kalkulatorom, zanim użytkownik cokolwiek zapisze.
 */
function initialSettings(): UserSettings {
  return {
    uid: '',
    ...defaultUserSettingsDraft(),
    updatedAt: new Date(0),
    schemaVersion: SCHEMA_VERSION,
  };
}

export const useSettingsStore = create<SettingsState>(set => ({
  settings: initialSettings(),
  status: 'idle',
  hasError: false,

  subscribe: () => {
    set({status: 'loading', hasError: false});

    return observeUserSettings({
      onChange: settings => {
        set({settings, status: 'ready', hasError: false});
      },
      onError: error => {
        console.error('Nie udało się odczytać ustawień:', error);
        set({status: 'error', hasError: true});
      },
    });
  },

  save: async draft => {
    try {
      await saveUserSettings(draft);
      return true;
    } catch (error) {
      console.error('Nie udało się zapisać ustawień:', error);
      return false;
    }
  },
}));
