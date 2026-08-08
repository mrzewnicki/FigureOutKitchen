import {CanonicalQuantity, Quantity} from '@/domain/types';

/**
 * Prezentacja ilości. Zaokrąglamy dopiero tutaj — obliczenia w `src/domain`
 * pracują na pełnej precyzji (docs/04-domain-algorithms.md §2).
 */
export function formatAmount(value: number, maximumDecimals = 2): string {
  const factor = 10 ** maximumDecimals;
  const rounded = Math.round(value * factor) / factor;
  return String(rounded).replace('.', ',');
}

export function formatQuantity(
  quantity: Quantity | CanonicalQuantity,
  unitLabel: string,
): string {
  return `${formatAmount(quantity.amount)} ${unitLabel}`;
}
