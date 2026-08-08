/** Progi ostrzeżeń o terminie ważności (plan MVP 1, krok 2.7). */

/** Do tylu dni przed terminem pokazujemy ostrzeżenie. */
export const EXPIRY_WARNING_DAYS = 3;

/** Kolejność jednostek bazowych przy wyborze jednostki agregacji stanu. */
export const BASE_UNIT_PRIORITY = ['g', 'ml', 'piece'] as const;
