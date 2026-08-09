import {TFunction} from 'i18next';

import {
  CUSTOM_MEAL_SLOT_KEY,
  normalizeTimeOfDay,
} from '@/domain/settings/mealSlots';
import {MealSlotDefinition} from '@/domain/types';

/** Nazwa slotu do UI: własna albo tłumaczenie klucza i18n. */
export function slotDisplayName(
  slot: MealSlotDefinition | undefined,
  t: TFunction,
  fallbackIndex?: number,
): string {
  if (!slot) {
    return t('calendar.slot.outOfPlan', {
      index: (fallbackIndex ?? 0) + 1,
    });
  }

  if (
    slot.nameKey === CUSTOM_MEAL_SLOT_KEY &&
    slot.customName &&
    slot.customName.trim().length > 0
  ) {
    return slot.customName.trim();
  }

  // nameKey pochodzi z ustawień użytkownika (meals.slot.* lub custom).
  return t(slot.nameKey as 'meals.slot.custom');
}

/** Nagłówek slotu z opcjonalną godziną spożycia. */
export function slotHeading(
  slot: MealSlotDefinition | undefined,
  t: TFunction,
  fallbackIndex?: number,
): string {
  const name = slotDisplayName(slot, t, fallbackIndex);
  const time = slot ? normalizeTimeOfDay(slot.timeOfDay) : undefined;
  return time ? `${time} · ${name}` : name;
}
