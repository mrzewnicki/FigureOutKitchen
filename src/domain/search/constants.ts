/** Progi dopasowania nazw. Wartości wg docs/04-domain-algorithms.md §11. */

/** Maksymalna odległość Levenshteina uznawana za literówkę. */
export const FUZZY_MAX_DISTANCE = 2;

/**
 * Dopasowanie rozmyte tylko dla dłuższych słów. Przy krótkich dwa znaki
 * różnicy zmieniają znaczenie („sok" ↔ „sos"), więc byłoby szkodliwe.
 */
export const FUZZY_MIN_WORD_LENGTH = 5;

/** Kolejność jakości dopasowania — mniejsza liczba wygrywa. */
export const MATCH_KIND_RANK = {
  exact: 0,
  prefix: 1,
  contains: 2,
  fuzzy: 3,
} as const;
