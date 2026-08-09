import {BalanceRules, DEFAULT_BALANCE_RULES} from '../types';
import {balanceRulesWarnings, macroBalance} from './balance';

const rules: BalanceRules = DEFAULT_BALANCE_RULES;

describe('macroBalance', () => {
  it('uznaje posiłek w zakresach za zbilansowany', () => {
    // 25 g białka (100 kcal), 45 g węgli (180 kcal), 8,9 g tłuszczu (80 kcal)
    const result = macroBalance(
      {protein: 25, carbs: 45, fat: 8.9},
      rules,
    );

    expect(result.status).toBe('balanced');
    expect(result.perMacro.protein.pct).toBeCloseTo(27.8, 1);
    expect(result.kcalFromMacros).toBeCloseTo(360.1, 1);
  });

  it('procenty sumują się do stu', () => {
    const result = macroBalance({protein: 30, carbs: 50, fat: 20}, rules);

    const sum =
      result.perMacro.protein.pct +
      result.perMacro.carbs.pct +
      result.perMacro.fat.pct;

    expect(sum).toBeCloseTo(100);
  });

  it('daje status near przy odchyleniu do pięciu punktów', () => {
    // Białko 18% (2 p.p. poniżej minimum), reszta w zakresach.
    const result = macroBalance({protein: 18, carbs: 46, fat: 15.1}, rules);

    expect(result.status).toBe('near');
    expect(result.perMacro.protein.inRange).toBe(false);
    expect(result.perMacro.protein.deltaPp).toBeLessThanOrEqual(5);
  });

  it('daje status unbalanced przy dużym odchyleniu', () => {
    const result = macroBalance({protein: 5, carbs: 20, fat: 40}, rules);

    expect(result.status).toBe('unbalanced');
    expect(result.perMacro.fat.inRange).toBe(false);
  });

  it('zwraca unknown, gdy nie ma z czego liczyć', () => {
    const result = macroBalance({kcal: 250}, rules);

    expect(result.status).toBe('unknown');
    expect(result.kcalFromMacros).toBe(0);
    expect(result.kcalForDisplay).toBe(250);
  });

  it('do prezentacji bierze kalorie z etykiety, procenty liczy z makro', () => {
    const result = macroBalance(
      {kcal: 400, protein: 25, carbs: 45, fat: 8.9},
      rules,
    );

    expect(result.kcalForDisplay).toBe(400);
    expect(result.kcalFromMacros).toBeCloseTo(360.1, 1);
  });

  it('oznacza rozjazd etykiety z sumą Atwatera powyżej dziesięciu procent', () => {
    const mismatched = macroBalance(
      {kcal: 600, protein: 25, carbs: 45, fat: 8.9},
      rules,
    );
    const consistent = macroBalance(
      {kcal: 370, protein: 25, carbs: 45, fat: 8.9},
      rules,
    );

    expect(mismatched.hasKcalMismatch).toBe(true);
    expect(consistent.hasKcalMismatch).toBe(false);
  });

  it('brak makra traktuje jak zero kalorii z tego makra', () => {
    const result = macroBalance({protein: 25}, rules);

    expect(result.perMacro.protein.pct).toBeCloseTo(100);
    expect(result.status).toBe('unbalanced');
  });
});

describe('balanceRulesWarnings', () => {
  it('nie ostrzega przy regułach domyślnych', () => {
    expect(balanceRulesWarnings(rules)).toEqual([]);
  });

  it('wykrywa odwrócony zakres', () => {
    expect(
      balanceRulesWarnings({
        ...rules,
        protein: {minPct: 40, maxPct: 20},
      }),
    ).toContain('range_inverted');
  });

  it('wykrywa reguły, których żaden posiłek nie spełni', () => {
    expect(
      balanceRulesWarnings({
        protein: {minPct: 40, maxPct: 50},
        carbs: {minPct: 40, maxPct: 50},
        fat: {minPct: 40, maxPct: 50},
      }),
    ).toContain('min_sum_over_100');

    expect(
      balanceRulesWarnings({
        protein: {minPct: 10, maxPct: 20},
        carbs: {minPct: 10, maxPct: 20},
        fat: {minPct: 10, maxPct: 20},
      }),
    ).toContain('max_sum_under_100');
  });
});
