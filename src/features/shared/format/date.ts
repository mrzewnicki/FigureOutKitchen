import {format} from 'date-fns';
import {pl} from 'date-fns/locale';

import {isoDateToLocalDate} from '@/domain/date/isoDate';
import {IsoDate} from '@/domain/types';

/** Zapis daty przyjęty w Polsce: DD.MM.RRRR (docs/09-localization.md). */
export function formatIsoDate(value: IsoDate): string {
  const date = isoDateToLocalDate(value);
  return date ? formatDate(date) : value;
}

/** Format krótki UI: `d MMM` (docs/09-localization.md). */
export function formatIsoDateShort(value: IsoDate): string {
  const date = isoDateToLocalDate(value);
  return date ? formatDateShort(date) : value;
}

export function formatDate(date: Date): string {
  const day = `${date.getDate()}`.padStart(2, '0');
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}`;
}

export function formatDateShort(date: Date): string {
  return format(date, 'd MMM', {locale: pl});
}

export function formatDateTime(date: Date): string {
  const hours = `${date.getHours()}`.padStart(2, '0');
  const minutes = `${date.getMinutes()}`.padStart(2, '0');
  return `${formatDate(date)}, ${hours}:${minutes}`;
}
