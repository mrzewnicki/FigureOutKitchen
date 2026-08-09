import {IsoDate} from '@/domain/types';

/** Schowek „kopiuj dzień" w obrębie sesji aplikacji. */
let sourceDate: IsoDate | undefined;

export function getDayClipboard(): IsoDate | undefined {
  return sourceDate;
}

export function setDayClipboard(date: IsoDate): void {
  sourceDate = date;
}

export function clearDayClipboard(): void {
  sourceDate = undefined;
}
