import {ActivityLevel, Sex} from '../types';

/**
 * BMI, BMR (Mifflin-St Jeor) i TDEE wg docs/04-domain-algorithms.md §10.
 * Wyniki są **sugestią**, nie zaleceniem medycznym — UI musi to komunikować,
 * a TDEE nie staje się celem, dopóki użytkownik go nie zatwierdzi.
 */

export const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export function bmi(weightKg: number, heightCm: number): number | undefined {
  if (weightKg <= 0 || heightCm <= 0) {
    return undefined;
  }
  const heightMeters = heightCm / 100;
  return weightKg / (heightMeters * heightMeters);
}

export interface BmrInput {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  ageYears: number;
}

export function bmr(input: BmrInput): number | undefined {
  if (input.weightKg <= 0 || input.heightCm <= 0 || input.ageYears <= 0) {
    return undefined;
  }

  const base =
    10 * input.weightKg + 6.25 * input.heightCm - 5 * input.ageYears;

  return input.sex === 'male' ? base + 5 : base - 161;
}

export function tdee(
  bmrValue: number | undefined,
  activityLevel: ActivityLevel,
): number | undefined {
  if (bmrValue === undefined) {
    return undefined;
  }
  return bmrValue * ACTIVITY_FACTOR[activityLevel];
}

/** Wiek w pełnych latach na wskazany dzień; potrzebny do BMR. */
export function ageInYears(birthDate: Date, at: Date): number {
  let age = at.getFullYear() - birthDate.getFullYear();
  const monthDiff = at.getMonth() - birthDate.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && at.getDate() < birthDate.getDate())) {
    age -= 1;
  }

  return age;
}
