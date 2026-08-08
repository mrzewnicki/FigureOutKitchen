import {isoDateToLocalDate} from '@/domain/date/isoDate';
import {IsoDate} from '@/domain/types';

/** Zapis daty przyjęty w Polsce: DD.MM.RRRR (docs/09-localization.md). */
export function formatIsoDate(value: IsoDate): string {
  const date = isoDateToLocalDate(value);
  return date ? formatDate(date) : value;
}

export function formatDate(date: Date): string {
  const day = `${date.getDate()}`.padStart(2, '0');
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}`;
}

export function formatDateTime(date: Date): string {
  const hours = `${date.getHours()}`.padStart(2, '0');
  const minutes = `${date.getMinutes()}`.padStart(2, '0');
  return `${formatDate(date)}, ${hours}:${minutes}`;
}
