import {BalanceRules, MacroRange, NutritionFacts} from '../types';
import {
  KCAL_MISMATCH_THRESHOLD,
  KCAL_PER_GRAM,
  NEAR_BALANCE_TOLERANCE_PP,
} from './constants';

/**
 * Ocena zbilansowania wg reguł użytkownika (docs/04-domain-algorithms.md §4).
 *
 * Procenty liczymy zawsze względem sumy Atwatera, żeby sumowały się do 100.
 * Kalorie do prezentacji bierzemy z etykiety, jeśli są — producent zna swój
 * produkt lepiej niż nasze mnożenie.
 */

export type BalanceStatus = 'balanced' | 'near' | 'unbalanced' | 'unknown';

export type MacroKey = 'protein' | 'carbs' | 'fat';

export const MACRO_KEYS: readonly MacroKey[] = ['protein', 'carbs', 'fat'];

export interface MacroAssessment {
  pct: number;
  inRange: boolean;
  /** Odchylenie od najbliższej granicy zakresu w punktach procentowych. */
  deltaPp: number;
}

export interface BalanceResult {
  status: BalanceStatus;
  perMacro: Record<MacroKey, MacroAssessment>;
  kcalFromMacros: number;
  /** Kalorie do pokazania: z etykiety, a w razie braku suma Atwatera. */
  kcalForDisplay?: number;
  /** Rozjazd etykiety i sumy Atwatera powyżej progu — dane do weryfikacji. */
  hasKcalMismatch: boolean;
}

export function macroBalance(
  nutrition: NutritionFacts,
  rules: BalanceRules,
): BalanceResult {
  const kcal = {
    protein: (nutrition.protein ?? 0) * KCAL_PER_GRAM.protein,
    carbs: (nutrition.carbs ?? 0) * KCAL_PER_GRAM.carbs,
    fat: (nutrition.fat ?? 0) * KCAL_PER_GRAM.fat,
  };
  const kcalFromMacros = kcal.protein + kcal.carbs + kcal.fat;

  const hasKcalMismatch =
    nutrition.kcal !== undefined &&
    kcalFromMacros > 0 &&
    Math.abs(nutrition.kcal - kcalFromMacros) / kcalFromMacros >
      KCAL_MISMATCH_THRESHOLD;

  if (kcalFromMacros === 0) {
    return {
      status: 'unknown',
      perMacro: {
        protein: emptyAssessment(),
        carbs: emptyAssessment(),
        fat: emptyAssessment(),
      },
      kcalFromMacros: 0,
      kcalForDisplay: nutrition.kcal,
      hasKcalMismatch: false,
    };
  }

  const perMacro = {
    protein: assess((kcal.protein / kcalFromMacros) * 100, rules.protein),
    carbs: assess((kcal.carbs / kcalFromMacros) * 100, rules.carbs),
    fat: assess((kcal.fat / kcalFromMacros) * 100, rules.fat),
  };

  const worstDelta = Math.max(
    ...MACRO_KEYS.map(macro => perMacro[macro].deltaPp),
  );

  const status: BalanceStatus =
    worstDelta === 0
      ? 'balanced'
      : worstDelta <= NEAR_BALANCE_TOLERANCE_PP
      ? 'near'
      : 'unbalanced';

  return {
    status,
    perMacro,
    kcalFromMacros,
    kcalForDisplay: nutrition.kcal ?? kcalFromMacros,
    hasKcalMismatch,
  };
}

/**
 * Reguły, w których żaden posiłek nie może być zbilansowany, są dopuszczalne —
 * ostrzegamy, nie blokujemy (docs/06-features/07-user-settings.md).
 */
export function balanceRulesWarnings(rules: BalanceRules): Array<
  'range_inverted' | 'min_sum_over_100' | 'max_sum_under_100'
> {
  const warnings: Array<
    'range_inverted' | 'min_sum_over_100' | 'max_sum_under_100'
  > = [];

  if (MACRO_KEYS.some(macro => rules[macro].minPct > rules[macro].maxPct)) {
    warnings.push('range_inverted');
  }

  const minSum = MACRO_KEYS.reduce(
    (sum, macro) => sum + rules[macro].minPct,
    0,
  );
  const maxSum = MACRO_KEYS.reduce(
    (sum, macro) => sum + rules[macro].maxPct,
    0,
  );

  if (minSum > 100) {
    warnings.push('min_sum_over_100');
  }
  if (maxSum < 100) {
    warnings.push('max_sum_under_100');
  }

  return warnings;
}

function assess(pct: number, range: MacroRange): MacroAssessment {
  const inRange = pct >= range.minPct && pct <= range.maxPct;
  const deltaPp = inRange
    ? 0
    : pct < range.minPct
    ? range.minPct - pct
    : pct - range.maxPct;

  return {pct, inRange, deltaPp};
}

function emptyAssessment(): MacroAssessment {
  return {pct: 0, inRange: false, deltaPp: 0};
}
