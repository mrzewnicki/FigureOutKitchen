import {addDaysToIso, toIsoDate} from '../date/isoDate';
import {shiftWeek, startOfWeekMonday, weekDates} from './week';

describe('week', () => {
  it('ustawia początek tygodnia na poniedziałek', () => {
    // 2026-08-09 to niedziela
    expect(startOfWeekMonday(new Date(2026, 7, 9))).toBe('2026-08-03');
    // 2026-08-10 to poniedziałek
    expect(startOfWeekMonday(new Date(2026, 7, 10))).toBe('2026-08-10');
  });

  it('zwraca siedem kolejnych dni od poniedziałku', () => {
    expect(weekDates('2026-08-10')).toEqual([
      '2026-08-10',
      '2026-08-11',
      '2026-08-12',
      '2026-08-13',
      '2026-08-14',
      '2026-08-15',
      '2026-08-16',
    ]);
  });

  it('przesuwa tydzień o pełne tygodnie', () => {
    expect(shiftWeek('2026-08-10', 1)).toBe('2026-08-17');
    expect(shiftWeek('2026-08-10', -1)).toBe('2026-08-03');
  });

  it('toIsoDate lokalny zgadza się z addDaysToIso w obrębie tygodnia', () => {
    const start = toIsoDate(new Date(2026, 7, 10));
    expect(addDaysToIso(start, 6)).toBe(weekDates(start)[6]);
  });
});
