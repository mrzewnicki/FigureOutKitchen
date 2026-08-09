import {NutritionFacts} from '../types';

/** Współczynniki Atwatera (docs/04-domain-algorithms.md §4). */
export const KCAL_PER_GRAM = {
  protein: 4,
  carbs: 4,
  fat: 9,
} as const;

/** Podstawa danych z etykiety: wartości dotyczą 100 g albo 100 ml. */
export const NUTRITION_BASIS_AMOUNT = 100;

/** Odchylenie od reguły do 5 p.p. traktujemy jako „blisko", nie „niezbilansowane". */
export const NEAR_BALANCE_TOLERANCE_PP = 5;

/**
 * Powyżej tego rozjazdu między `kcal` z etykiety a sumą Atwatera dane produktu
 * wymagają weryfikacji — najczęściej to literówka w gramaturze.
 */
export const KCAL_MISMATCH_THRESHOLD = 0.1;

/** Pola sumowalne. `micro` scalamy osobno, bo to mapa, nie liczba. */
export const NUTRITION_NUMERIC_FIELDS = [
  'kcal',
  'protein',
  'fat',
  'saturatedFat',
  'carbs',
  'sugars',
  'fiber',
  'salt',
  'sodium',
] as const satisfies readonly (keyof NutritionFacts)[];

export type NutritionNumericField = (typeof NUTRITION_NUMERIC_FIELDS)[number];
