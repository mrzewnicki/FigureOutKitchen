import {MealSlotDefinition} from '../types';

/**
 * Klucze i18n dla domyślnych nazw slotów. Własna nazwa idzie w `customName`,
 * a `nameKey` zostaje jako `meals.slot.custom` — wtedy UI nie miesza tłumaczenia
 * z tekstem użytkownika.
 */
export const MEAL_SLOT_PRESET_KEYS = [
  'meals.slot.breakfast',
  'meals.slot.secondBreakfast',
  'meals.slot.lunch',
  'meals.slot.snack',
  'meals.slot.dinner',
  'meals.slot.custom',
] as const;

export type MealSlotPresetKey = (typeof MEAL_SLOT_PRESET_KEYS)[number];

export const CUSTOM_MEAL_SLOT_KEY: MealSlotPresetKey = 'meals.slot.custom';

/** Górny limit liczby posiłków w dniu — planowanie, nie bufet. */
export const MAX_MEAL_SLOTS = 8;

const TIME_OF_DAY_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Po dodaniu, usunięciu lub przeniesieniu indeksy muszą iść kolejno od 0. */
export function reindexMealSlots(
  slots: readonly MealSlotDefinition[],
): MealSlotDefinition[] {
  return slots.map((slot, index) => ({
    ...slot,
    index,
    customName: slot.customName?.trim() || undefined,
    timeOfDay: normalizeTimeOfDay(slot.timeOfDay),
  }));
}

export function moveMealSlot(
  slots: readonly MealSlotDefinition[],
  fromIndex: number,
  toIndex: number,
): MealSlotDefinition[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= slots.length ||
    toIndex >= slots.length ||
    fromIndex === toIndex
  ) {
    return [...slots];
  }

  const next = [...slots];
  const moved = next[fromIndex];
  if (!moved) {
    return [...slots];
  }
  next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return reindexMealSlots(next);
}

export function addMealSlot(
  slots: readonly MealSlotDefinition[],
): MealSlotDefinition[] {
  if (slots.length >= MAX_MEAL_SLOTS) {
    return [...slots];
  }
  return reindexMealSlots([
    ...slots,
    {index: slots.length, nameKey: CUSTOM_MEAL_SLOT_KEY},
  ]);
}

export function removeMealSlot(
  slots: readonly MealSlotDefinition[],
  index: number,
): MealSlotDefinition[] {
  if (slots.length <= 1) {
    return [...slots];
  }
  return reindexMealSlots(slots.filter(slot => slot.index !== index));
}

/**
 * Ustawia liczbę posiłków dziennie — to steruje slotami w kalendarzu.
 * Dokładanie / obcinanie od końca; istniejące nazwy i godziny zostają.
 */
export function setMealSlotCount(
  slots: readonly MealSlotDefinition[],
  count: number,
): MealSlotDefinition[] {
  const target = Math.max(1, Math.min(MAX_MEAL_SLOTS, Math.floor(count)));
  let next = [...slots];
  while (next.length < target) {
    next = addMealSlot(next);
  }
  while (next.length > target) {
    const last = next[next.length - 1];
    if (!last) {
      break;
    }
    next = removeMealSlot(next, last.index);
  }
  return next;
}

export function isValidTimeOfDay(value: string): boolean {
  return TIME_OF_DAY_PATTERN.test(value);
}

export function normalizeTimeOfDay(
  value: string | undefined,
): string | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  return isValidTimeOfDay(trimmed) ? trimmed : undefined;
}

/** Przesuwa godzinę o minuty (lokalny dzień, zawija 0–23:59). */
export function shiftTimeOfDay(
  value: string | undefined,
  deltaMinutes: number,
): string {
  const base = normalizeTimeOfDay(value) ?? '12:00';
  const [hoursRaw, minutesRaw] = base.split(':');
  const total =
    (((Number(hoursRaw) * 60 + Number(minutesRaw) + deltaMinutes) % (24 * 60)) +
      24 * 60) %
    (24 * 60);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${`${hours}`.padStart(2, '0')}:${`${minutes}`.padStart(2, '0')}`;
}

/** Sortowanie slotów: najpierw po godzinie (jeśli jest), potem po index. */
export function compareMealSlots(
  left: MealSlotDefinition,
  right: MealSlotDefinition,
): number {
  const leftTime = normalizeTimeOfDay(left.timeOfDay);
  const rightTime = normalizeTimeOfDay(right.timeOfDay);
  if (leftTime && rightTime && leftTime !== rightTime) {
    return leftTime < rightTime ? -1 : 1;
  }
  if (leftTime && !rightTime) {
    return -1;
  }
  if (!leftTime && rightTime) {
    return 1;
  }
  return left.index - right.index;
}

export function sortMealSlots(
  slots: readonly MealSlotDefinition[],
): MealSlotDefinition[] {
  return [...slots].sort(compareMealSlots);
}
