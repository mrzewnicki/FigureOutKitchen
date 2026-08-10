import {DEFAULT_BALANCE_RULES, UserSettingsDraft} from '@/domain/types';

import {decodeUserSettings, encodeUserSettingsDraft} from './settingsCodec';

describe('decodeUserSettings', () => {
  it('brak dokumentu daje ustawienia domyślne', () => {
    const result = decodeUserSettings('uid-1', undefined);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.balanceRules).toEqual(DEFAULT_BALANCE_RULES);
    expect(result.value.mealSlots).toHaveLength(4);
    expect(result.value.voiceAssistantEnabled).toBe(false);
  });

  it('uzupełnia brakujące sekcje wartościami domyślnymi', () => {
    const result = decodeUserSettings('uid-1', {
      weightKg: 80,
      updatedAt: {toDate: () => new Date('2026-08-08T10:00:00Z')},
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.weightKg).toBe(80);
    expect(result.value.balanceRules).toEqual(DEFAULT_BALANCE_RULES);
    expect(result.value.shoppingGrouping).toBe('by_category');
    expect(result.value.controlsSide).toBe('right');
  });

  it('czyta zapisane reguły zamiast domyślnych', () => {
    const result = decodeUserSettings('uid-1', {
      balanceRules: {
        protein: {minPct: 25, maxPct: 35},
        carbs: {minPct: 35, maxPct: 45},
        fat: {minPct: 25, maxPct: 35},
      },
      updatedAt: {toDate: () => new Date('2026-08-08T10:00:00Z')},
    });

    expect(result.ok && result.value.balanceRules.protein).toEqual({
      minPct: 25,
      maxPct: 35,
    });
  });

  it('odrzuca dokument o złym kształcie', () => {
    const result = decodeUserSettings('uid-1', {
      balanceRules: {protein: {minPct: 'dużo'}},
    });

    expect(result.ok).toBe(false);
  });
});

describe('encodeUserSettingsDraft', () => {
  it('pomija pola profilu, których użytkownik nie podał', () => {
    const draft: UserSettingsDraft = {
      balanceRules: DEFAULT_BALANCE_RULES,
      mealSlots: [],
      shoppingGrouping: 'by_category',
      controlsSide: 'right',
      voiceAssistantEnabled: false,
      ttsEnabled: false,
      ttsRate: 1,
      cookingContinuousListen: false,
    };

    const encoded = encodeUserSettingsDraft(draft, new Date());

    expect(encoded).not.toHaveProperty('weightKg');
    expect(encoded).not.toHaveProperty('sex');
    expect(encoded.balanceRules).toEqual(DEFAULT_BALANCE_RULES);
  });
});
