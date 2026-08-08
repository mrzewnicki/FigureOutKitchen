import {IsoDate} from '../types';

/**
 * `IsoDate` to dzień lokalny użytkownika ('YYYY-MM-DD'), nie moment w czasie.
 * Data ważności „do 12 marca" nie zmienia się przy podróży między strefami,
 * dlatego trzymamy ją jako tekst, a różnice dni liczymy na komponentach daty
 * przez UTC — inaczej zmiana czasu na letni dawałaby błąd o jeden dzień.
 */

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export function toIsoDate(date: Date): IsoDate {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidIsoDate(value: string): boolean {
  return parseIsoParts(value) !== undefined;
}

/** Zwraca lokalną północ podanego dnia — do prezentacji i formatowania. */
export function isoDateToLocalDate(value: IsoDate): Date | undefined {
  const parts = parseIsoParts(value);
  if (!parts) {
    return undefined;
  }
  return new Date(parts.year, parts.month - 1, parts.day);
}

/** Liczba pełnych dni od `from` do `to`. Ujemna, gdy `to` jest wcześniej. */
export function daysBetweenIso(from: IsoDate, to: IsoDate): number | undefined {
  const start = parseIsoParts(from);
  const end = parseIsoParts(to);
  if (!start || !end) {
    return undefined;
  }
  const startUtc = Date.UTC(start.year, start.month - 1, start.day);
  const endUtc = Date.UTC(end.year, end.month - 1, end.day);
  return Math.round((endUtc - startUtc) / MILLISECONDS_PER_DAY);
}

export function addDaysToIso(
  value: IsoDate,
  days: number,
): IsoDate | undefined {
  const parts = parseIsoParts(value);
  if (!parts) {
    return undefined;
  }
  const shifted = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day + days),
  );
  const year = shifted.getUTCFullYear();
  const month = `${shifted.getUTCMonth() + 1}`.padStart(2, '0');
  const day = `${shifted.getUTCDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Porównanie leksykograficzne działa dla tego formatu i jest najtańsze. */
export function compareIsoDate(left: IsoDate, right: IsoDate): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

interface IsoParts {
  year: number;
  month: number;
  day: number;
}

function parseIsoParts(value: string): IsoParts | undefined {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return undefined;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return undefined;
  }

  // Odrzuca daty typu 2026-02-31, których JavaScript sam by „poprawił".
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return undefined;
  }

  return {year, month, day};
}
