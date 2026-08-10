import {Id, IsoDate} from './common';
import {ShoppingGrouping} from './shopping';

export type Sex = 'male' | 'female';

/** Strona szyny przycisków akcji (asystent itd.). */
export type ControlsSide = 'left' | 'right';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export const ACTIVITY_LEVELS: readonly ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
];

/** Udział makroskładnika w kaloriach posiłku, w procentach. */
export interface MacroRange {
  minPct: number;
  maxPct: number;
}

export interface BalanceRules {
  protein: MacroRange;
  carbs: MacroRange;
  fat: MacroRange;
  dailyKcalTarget?: number;
  perMealKcalTolerancePct?: number;
}

/** Wartości domyślne ze specyfikacji (docs/06-features/07-user-settings.md). */
export const DEFAULT_BALANCE_RULES: BalanceRules = {
  protein: {minPct: 20, maxPct: 30},
  carbs: {minPct: 40, maxPct: 50},
  fat: {minPct: 20, maxPct: 30},
};

export interface MealSlotDefinition {
  index: number;
  /** Klucz i18n, np. 'meals.slot.breakfast'. */
  nameKey: string;
  customName?: string;
  /** Opcjonalna godzina spożycia w dniu lokalnym, format `HH:mm`. */
  timeOfDay?: string;
}

export const DEFAULT_MEAL_SLOTS: readonly MealSlotDefinition[] = [
  {index: 0, nameKey: 'meals.slot.breakfast'},
  {index: 1, nameKey: 'meals.slot.lunch'},
  {index: 2, nameKey: 'meals.slot.snack'},
  {index: 3, nameKey: 'meals.slot.dinner'},
];

export interface UserSettings {
  uid: Id;
  sex?: Sex;
  birthDate?: IsoDate;
  weightKg?: number;
  heightCm?: number;
  activityLevel?: ActivityLevel;
  balanceRules: BalanceRules;
  mealSlots: MealSlotDefinition[];
  shoppingGrouping: ShoppingGrouping;
  /** Lewa/prawa szyna przycisków akcji (FAB). */
  controlsSide: ControlsSide;
  voiceAssistantEnabled: boolean;
  ttsEnabled: boolean;
  /** Prędkość TTS, typowo 0.5–1.5. */
  ttsRate: number;
  /** Ciągły nasłuch w trybie gotowania. */
  cookingContinuousListen: boolean;
  updatedAt: Date;
  schemaVersion: number;
}

export type UserSettingsDraft = Omit<
  UserSettings,
  'uid' | 'updatedAt' | 'schemaVersion'
>;

export function defaultUserSettingsDraft(): UserSettingsDraft {
  return {
    balanceRules: DEFAULT_BALANCE_RULES,
    mealSlots: [...DEFAULT_MEAL_SLOTS],
    shoppingGrouping: 'by_category',
    controlsSide: 'right',
    voiceAssistantEnabled: false,
    ttsEnabled: false,
    ttsRate: 1,
    cookingContinuousListen: false,
  };
}
