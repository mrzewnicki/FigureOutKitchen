import {addDaysToIso, toIsoDate} from '../date/isoDate';
import {IsoDate} from '../types';

/** Tydzień kalendarza zaczyna się w poniedziałek (lokalnie). */
export function startOfWeekMonday(date: Date = new Date()): IsoDate {
  const local = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = local.getDay(); // 0 = niedziela
  const offset = day === 0 ? -6 : 1 - day;
  local.setDate(local.getDate() + offset);
  return toIsoDate(local);
}

export function weekDates(weekStart: IsoDate): IsoDate[] {
  const dates: IsoDate[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const next = addDaysToIso(weekStart, offset);
    if (next) {
      dates.push(next);
    }
  }
  return dates;
}

export function shiftWeek(weekStart: IsoDate, weeks: number): IsoDate {
  return addDaysToIso(weekStart, weeks * 7) ?? weekStart;
}
