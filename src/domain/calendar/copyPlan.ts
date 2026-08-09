import {addDaysToIso, daysBetweenIso} from '../date/isoDate';
import {Id, IsoDate, PlannedMeal, PlannedMealDraft} from '../types';

/**
 * Kopiowanie dnia/tygodnia. Nowe posiłki startują jako `planned`.
 * Powiązania leftover przy kopiowaniu kasujemy — inaczej wskazywałyby
 * na posiłki spoza skopiowanego zakresu.
 */

export function cloneMealDraft(
  meal: PlannedMeal,
  overrides: Partial<Pick<PlannedMealDraft, 'date' | 'slotIndex'>>,
  newEntryId: () => Id,
): PlannedMealDraft {
  return {
    date: overrides.date ?? meal.date,
    slotIndex: overrides.slotIndex ?? meal.slotIndex,
    status: 'planned',
    note: meal.note,
    entries: meal.entries.map(entry => ({
      ...entry,
      id: newEntryId(),
      fromLeftoverOfMealId: undefined,
    })),
  };
}

export function shiftDate(
  date: IsoDate,
  dayOffset: number,
): IsoDate | undefined {
  return addDaysToIso(date, dayOffset);
}

export function dayOffset(from: IsoDate, to: IsoDate): number | undefined {
  return daysBetweenIso(from, to);
}

/** Wszystkie posiłki z dnia źródłowego, przesunięte na dzień docelowy. */
export function draftsForCopiedDay(
  meals: readonly PlannedMeal[],
  sourceDate: IsoDate,
  targetDate: IsoDate,
  newEntryId: () => Id,
): PlannedMealDraft[] {
  return meals
    .filter(meal => meal.date === sourceDate)
    .map(meal => cloneMealDraft(meal, {date: targetDate}, newEntryId));
}

/**
 * Kopiuje cały tydzień (7 dni) o stałe przesunięcie w dniach
 * (np. −7 = „powtórz ubiegły tydzień” na bieżący).
 */
export function draftsForShiftedRange(
  meals: readonly PlannedMeal[],
  range: readonly IsoDate[],
  dayShift: number,
  newEntryId: () => Id,
): PlannedMealDraft[] {
  const rangeSet = new Set(range);
  const drafts: PlannedMealDraft[] = [];

  for (const meal of meals) {
    if (!rangeSet.has(meal.date)) {
      continue;
    }
    const target = addDaysToIso(meal.date, dayShift);
    if (!target) {
      continue;
    }
    drafts.push(cloneMealDraft(meal, {date: target}, newEntryId));
  }

  return drafts;
}
