import {NutritionFacts} from '../types';
import {NUTRITION_NUMERIC_FIELDS} from './constants';

/**
 * Operacje na wartościach odżywczych. `undefined` znaczy „nie wiemy" i takie
 * pole nie może zamienić się w `0` — inaczej suma udawałaby pewność, której nie
 * mamy (docs/03-data-model.md).
 */

export function scaleFacts(
  facts: NutritionFacts,
  factor: number,
): NutritionFacts {
  const result: NutritionFacts = {};

  for (const field of NUTRITION_NUMERIC_FIELDS) {
    const value = facts[field];
    if (value !== undefined) {
      result[field] = value * factor;
    }
  }

  if (facts.micro) {
    const micro: Record<string, number> = {};
    for (const [key, value] of Object.entries(facts.micro)) {
      micro[key] = value * factor;
    }
    result.micro = micro;
  }

  return result;
}

/**
 * Suma dwóch zestawów. Pole nieznane u jednego składnika nie zeruje sumy —
 * dochodzi tylko to, co znamy, a niepełne pokrycie raportujemy osobno
 * (`coverage`).
 */
export function addFacts(
  left: NutritionFacts,
  right: NutritionFacts,
): NutritionFacts {
  const result: NutritionFacts = {};

  for (const field of NUTRITION_NUMERIC_FIELDS) {
    const sum = addOptional(left[field], right[field]);
    if (sum !== undefined) {
      result[field] = sum;
    }
  }

  if (left.micro || right.micro) {
    const micro: Record<string, number> = {...left.micro};
    for (const [key, value] of Object.entries(right.micro ?? {})) {
      micro[key] = (micro[key] ?? 0) + value;
    }
    result.micro = micro;
  }

  return result;
}

export function sumFacts(items: readonly NutritionFacts[]): NutritionFacts {
  return items.reduce<NutritionFacts>(
    (accumulator, item) => addFacts(accumulator, item),
    {},
  );
}

export function hasAnyValue(facts: NutritionFacts): boolean {
  return (
    NUTRITION_NUMERIC_FIELDS.some(field => facts[field] !== undefined) ||
    Object.keys(facts.micro ?? {}).length > 0
  );
}

function addOptional(
  left: number | undefined,
  right: number | undefined,
): number | undefined {
  if (left === undefined) {
    return right;
  }
  if (right === undefined) {
    return left;
  }
  return left + right;
}
