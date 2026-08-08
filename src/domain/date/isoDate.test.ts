import {
  addDaysToIso,
  compareIsoDate,
  daysBetweenIso,
  isValidIsoDate,
  toIsoDate,
} from './isoDate';

describe('toIsoDate', () => {
  it('formatuje datę lokalną z zerami wiodącymi', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toIsoDate(new Date(2026, 11, 31))).toBe('2026-12-31');
  });
});

describe('isValidIsoDate', () => {
  it('przyjmuje poprawny format', () => {
    expect(isValidIsoDate('2026-03-12')).toBe(true);
  });

  it('odrzuca zły format', () => {
    expect(isValidIsoDate('12.03.2026')).toBe(false);
    expect(isValidIsoDate('2026-3-12')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('odrzuca datę nieistniejącą', () => {
    expect(isValidIsoDate('2026-02-31')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
  });

  it('przyjmuje 29 lutego w roku przestępnym', () => {
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
  });
});

describe('daysBetweenIso', () => {
  it('liczy różnicę dni', () => {
    expect(daysBetweenIso('2026-03-10', '2026-03-13')).toBe(3);
    expect(daysBetweenIso('2026-03-13', '2026-03-10')).toBe(-3);
    expect(daysBetweenIso('2026-03-10', '2026-03-10')).toBe(0);
  });

  it('nie myli się na zmianie czasu na letni', () => {
    expect(daysBetweenIso('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('liczy przez granicę roku', () => {
    expect(daysBetweenIso('2026-12-30', '2027-01-02')).toBe(3);
  });

  it('zwraca undefined dla niepoprawnej daty', () => {
    expect(daysBetweenIso('2026-02-31', '2026-03-01')).toBeUndefined();
  });
});

describe('addDaysToIso', () => {
  it('przesuwa datę przez granicę miesiąca', () => {
    expect(addDaysToIso('2026-01-30', 3)).toBe('2026-02-02');
  });

  it('przesuwa wstecz', () => {
    expect(addDaysToIso('2026-01-02', -3)).toBe('2025-12-30');
  });
});

describe('compareIsoDate', () => {
  it('porządkuje rosnąco', () => {
    const dates = ['2026-05-01', '2026-01-09', '2026-01-10'];
    expect([...dates].sort(compareIsoDate)).toEqual([
      '2026-01-09',
      '2026-01-10',
      '2026-05-01',
    ]);
  });
});
