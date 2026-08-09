import {ageInYears, bmi, bmr, tdee} from './bodyMetrics';

describe('bmi', () => {
  it('liczy wskaźnik z wagi i wzrostu', () => {
    expect(bmi(80, 180)).toBeCloseTo(24.69, 2);
  });

  it('odrzuca dane niedodatnie', () => {
    expect(bmi(0, 180)).toBeUndefined();
    expect(bmi(80, 0)).toBeUndefined();
  });
});

describe('bmr', () => {
  it('liczy wzorem Mifflin-St Jeor dla mężczyzny', () => {
    expect(bmr({sex: 'male', weightKg: 80, heightCm: 180, ageYears: 30})).toBe(
      10 * 80 + 6.25 * 180 - 5 * 30 + 5,
    );
  });

  it('liczy wzorem Mifflin-St Jeor dla kobiety', () => {
    expect(bmr({sex: 'female', weightKg: 65, heightCm: 168, ageYears: 30})).toBe(
      10 * 65 + 6.25 * 168 - 5 * 30 - 161,
    );
  });

  it('bez kompletnych danych nie zgaduje', () => {
    expect(
      bmr({sex: 'male', weightKg: 0, heightCm: 180, ageYears: 30}),
    ).toBeUndefined();
  });
});

describe('tdee', () => {
  it('mnoży BMR przez współczynnik aktywności', () => {
    expect(tdee(1700, 'moderate')).toBeCloseTo(2635);
  });

  it('bez BMR nie ma wyniku', () => {
    expect(tdee(undefined, 'active')).toBeUndefined();
  });
});

describe('ageInYears', () => {
  it('liczy pełne lata', () => {
    expect(
      ageInYears(new Date(1990, 5, 15), new Date(2026, 7, 8)),
    ).toBe(36);
  });

  it('nie zalicza roku przed urodzinami', () => {
    expect(ageInYears(new Date(1990, 8, 15), new Date(2026, 7, 8))).toBe(35);
    expect(ageInYears(new Date(1990, 7, 9), new Date(2026, 7, 8))).toBe(35);
  });
});
