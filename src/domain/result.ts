/**
 * Wynik operacji, która może się nie udać w sposób przewidywalny.
 *
 * Domena nie rzuca wyjątkami dla przypadków spodziewanych (brak gęstości, brak
 * gramatury opakowania) — zwraca błąd jako wartość, żeby warstwa wyżej musiała
 * się nim zająć. Wyjątki zostawiamy dla błędów programisty.
 */

export type Result<T, E> = {ok: true; value: T} | {ok: false; error: E};

export function ok<T>(value: T): Result<T, never> {
  return {ok: true, value};
}

export function err<E>(error: E): Result<never, E> {
  return {ok: false, error};
}
