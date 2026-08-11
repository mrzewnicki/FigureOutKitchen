import {
  NutritionBasis,
  NutritionFacts,
  Unit,
} from '@/domain/types';

/**
 * Porównanie pól produktu (formularz vs OCR etykiety).
 * Czysta funkcja — zero I/O. docs/06-features/09-ai.md AI #5.
 */

export interface ComparableProductFields {
  name?: string;
  brand?: string;
  ingredientsText?: string;
  allergens?: string[];
  /** EAN-8/13 z OCR — po walidacji checksum. */
  barcodes?: string[];
  nutritionBasis?: NutritionBasis;
  nutrition?: NutritionFacts;
  packageAmount?: number;
  packageUnit?: Unit;
}

export type NutritionMacroKey =
  | 'kcal'
  | 'protein'
  | 'fat'
  | 'saturatedFat'
  | 'carbs'
  | 'sugars'
  | 'fiber'
  | 'salt'
  | 'sodium';

export type ProductFieldPath =
  | 'name'
  | 'brand'
  | 'ingredientsText'
  | 'allergens'
  | 'barcodes'
  | 'nutritionBasis'
  | 'packageAmount'
  | 'packageUnit'
  | `nutrition.${NutritionMacroKey}`
  | `nutrition.micro.${string}`;

export type ProductFieldValue = string | number | string[];

export interface ProductFieldDiff {
  field: ProductFieldPath;
  /** 'same' nigdy nie trafia do wyniku — pomijane. */
  status: 'new' | 'changed';
  previousValue?: ProductFieldValue;
  newValue: ProductFieldValue;
}

const MACRO_KEYS: readonly NutritionMacroKey[] = [
  'kcal',
  'protein',
  'fat',
  'saturatedFat',
  'carbs',
  'sugars',
  'fiber',
  'salt',
  'sodium',
];

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function numbersEqual(a: number, b: number): boolean {
  return roundOneDecimal(a) === roundOneDecimal(b);
}

function normalizeAllergens(values: string[]): string[] {
  const set = new Set(
    values.map(item => item.trim().toLowerCase()).filter(Boolean),
  );
  return [...set].sort();
}

function allergensEqual(a: string[], b: string[]): boolean {
  const left = normalizeAllergens(a);
  const right = normalizeAllergens(b);
  if (left.length !== right.length) {
    return false;
  }
  return left.every((value, index) => value === right[index]);
}

function pushDiff(
  out: ProductFieldDiff[],
  field: ProductFieldPath,
  previous: ProductFieldValue | undefined,
  next: ProductFieldValue,
  isSame: boolean,
): void {
  if (isSame) {
    return;
  }
  if (previous === undefined) {
    out.push({field, status: 'new', newValue: next});
    return;
  }
  out.push({
    field,
    status: 'changed',
    previousValue: previous,
    newValue: next,
  });
}

function isPresentString(value: string | undefined): value is string {
  return value !== undefined && value.trim().length > 0;
}

/**
 * Zwraca tylko pola obecne w `scanned`, które są nowe lub różne od `current`.
 * Pola identyczne oraz nieobecne w skanie są pomijane.
 */
export function diffProductFields(
  current: ComparableProductFields,
  scanned: ComparableProductFields,
): ProductFieldDiff[] {
  const diffs: ProductFieldDiff[] = [];

  if (isPresentString(scanned.name)) {
    const previous = isPresentString(current.name) ? current.name : undefined;
    pushDiff(
      diffs,
      'name',
      previous,
      scanned.name,
      previous !== undefined &&
        normalizeText(previous) === normalizeText(scanned.name),
    );
  }

  if (isPresentString(scanned.brand)) {
    const previous = isPresentString(current.brand) ? current.brand : undefined;
    pushDiff(
      diffs,
      'brand',
      previous,
      scanned.brand,
      previous !== undefined &&
        normalizeText(previous) === normalizeText(scanned.brand),
    );
  }

  if (isPresentString(scanned.ingredientsText)) {
    const previous = isPresentString(current.ingredientsText)
      ? current.ingredientsText
      : undefined;
    pushDiff(
      diffs,
      'ingredientsText',
      previous,
      scanned.ingredientsText,
      previous !== undefined &&
        normalizeText(previous) === normalizeText(scanned.ingredientsText),
    );
  }

  if (scanned.allergens !== undefined) {
    const next = scanned.allergens;
    const previous =
      current.allergens !== undefined ? current.allergens : undefined;
    const hasPrevious = previous !== undefined && previous.length > 0;
    // Pusta lista z OCR bez poprzedniej wartości nic nie wnosi.
    if (next.length > 0 || hasPrevious) {
      pushDiff(
        diffs,
        'allergens',
        hasPrevious ? previous : undefined,
        next,
        hasPrevious && allergensEqual(previous!, next),
      );
    }
  }

  if (scanned.barcodes !== undefined) {
    const next = scanned.barcodes;
    const previous =
      current.barcodes !== undefined ? current.barcodes : undefined;
    const hasPrevious = previous !== undefined && previous.length > 0;
    if (next.length > 0 || hasPrevious) {
      pushDiff(
        diffs,
        'barcodes',
        hasPrevious ? previous : undefined,
        next,
        hasPrevious && allergensEqual(previous!, next),
      );
    }
  }

  if (scanned.nutritionBasis !== undefined) {
    const previous = current.nutritionBasis;
    pushDiff(
      diffs,
      'nutritionBasis',
      previous,
      scanned.nutritionBasis,
      previous === scanned.nutritionBasis,
    );
  }

  if (scanned.packageAmount !== undefined) {
    const previous = current.packageAmount;
    pushDiff(
      diffs,
      'packageAmount',
      previous,
      scanned.packageAmount,
      previous !== undefined && numbersEqual(previous, scanned.packageAmount),
    );
  }

  if (scanned.packageUnit !== undefined) {
    const previous = current.packageUnit;
    pushDiff(
      diffs,
      'packageUnit',
      previous,
      scanned.packageUnit,
      previous === scanned.packageUnit,
    );
  }

  const scannedNutrition = scanned.nutrition;
  if (scannedNutrition) {
    for (const key of MACRO_KEYS) {
      const next = scannedNutrition[key];
      if (next === undefined) {
        continue;
      }
      const previous = current.nutrition?.[key];
      pushDiff(
        diffs,
        `nutrition.${key}`,
        previous,
        next,
        previous !== undefined && numbersEqual(previous, next),
      );
    }

    const micro = scannedNutrition.micro;
    if (micro) {
      for (const [key, next] of Object.entries(micro)) {
        if (typeof next !== 'number') {
          continue;
        }
        const previous = current.nutrition?.micro?.[key];
        pushDiff(
          diffs,
          `nutrition.micro.${key}`,
          previous,
          next,
          previous !== undefined && numbersEqual(previous, next),
        );
      }
    }
  }

  return diffs;
}
