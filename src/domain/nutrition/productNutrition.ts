import {NutritionFacts, Product, Quantity} from '../types';
import {convert, toCanonical} from '../units/convert';
import {NUTRITION_BASIS_AMOUNT} from './constants';
import {scaleFacts} from './facts';

/**
 * Wartości odżywcze dla podanej ilości produktu (docs/04-domain-algorithms.md §2).
 * Wzór: `value = valuePer100 × amount / 100`.
 *
 * Zwraca `undefined`, gdy produkt nie ma danych albo gdy ilości nie da się
 * przeliczyć na podstawę etykiety (np. przepis podaje sztuki, a produkt nie ma
 * gramatury sztuki). Nie zgadujemy — warstwa wyżej obniża `coverage`.
 */
export function productNutrition(
  product: Product,
  quantity: Quantity,
): NutritionFacts | undefined {
  if (!product.nutrition) {
    return undefined;
  }

  const canonical = toCanonical(quantity, product.measurement);
  if (!canonical.ok) {
    return undefined;
  }

  const basisUnit = product.nutritionBasis === 'per_100g' ? 'g' : 'ml';
  const inBasis = convert(canonical.value, basisUnit, product.measurement);
  if (!inBasis.ok) {
    return undefined;
  }

  return scaleFacts(
    product.nutrition,
    inBasis.value.amount / NUTRITION_BASIS_AMOUNT,
  );
}
