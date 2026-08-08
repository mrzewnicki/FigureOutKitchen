/**
 * Konwersje wartości między Firestore a domeną.
 *
 * Firestore zwraca znaczniki czasu jako własny `Timestamp`, a domena operuje na
 * `Date` (docs/03-data-model.md). Do zapisu odwrotnie: `Date` przekazujemy
 * bezpośrednio, bo sterownik sam zamienia go na `Timestamp`.
 */

interface TimestampLike {
  toDate: () => Date;
}

function isTimestampLike(value: unknown): value is TimestampLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as TimestampLike).toDate === 'function'
  );
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function toDate(value: unknown): Date | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }
  if (isTimestampLike(value)) {
    const date = value.toDate();
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  if (typeof value === 'string') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  return undefined;
}

/**
 * Firestore odrzuca pola o wartości `undefined`, a model danych używa
 * `undefined` na oznaczenie braku. Przed zapisem usuwamy takie klucze —
 * inaczej każdy produkt bez marki wywoływałby błąd zapisu.
 */
export function compact<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(item => compact(item)) as unknown as T;
  }

  if (value instanceof Date) {
    return value;
  }

  if (isRecord(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined) {
        continue;
      }
      result[key] = compact(item);
    }
    return result as unknown as T;
  }

  return value;
}
