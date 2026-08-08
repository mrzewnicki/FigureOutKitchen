import {daysBetweenIso} from '../date/isoDate';
import {IsoDate} from '../types';
import {EXPIRY_WARNING_DAYS} from './constants';

export type ExpiryStatus = 'expired' | 'warning' | 'ok' | 'none';

export interface ExpiryInfo {
  status: ExpiryStatus;
  /** Dni do terminu; ujemne, gdy termin minął. */
  daysLeft?: number;
}

/**
 * Ocena terminu ważności. Dzień terminu jest jeszcze dobry — produkt jest
 * przeterminowany od dnia następnego, tak jak czyta to użytkownik z etykiety.
 */
export function expiryInfo(
  expiryDate: IsoDate | undefined,
  today: IsoDate,
): ExpiryInfo {
  if (!expiryDate) {
    return {status: 'none'};
  }

  const daysLeft = daysBetweenIso(today, expiryDate);
  if (daysLeft === undefined) {
    return {status: 'none'};
  }

  if (daysLeft < 0) {
    return {status: 'expired', daysLeft};
  }
  if (daysLeft <= EXPIRY_WARNING_DAYS) {
    return {status: 'warning', daysLeft};
  }
  return {status: 'ok', daysLeft};
}

/** Najpilniejszy status z listy — do oznaczenia produktu na liście spiżarni. */
export function mostUrgentStatus(
  statuses: readonly ExpiryStatus[],
): ExpiryStatus {
  if (statuses.includes('expired')) {
    return 'expired';
  }
  if (statuses.includes('warning')) {
    return 'warning';
  }
  if (statuses.includes('ok')) {
    return 'ok';
  }
  return 'none';
}
