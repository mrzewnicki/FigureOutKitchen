import {DEFAULT_MEAL_SLOTS} from '../types';
import {
  addMealSlot,
  compareMealSlots,
  CUSTOM_MEAL_SLOT_KEY,
  MAX_MEAL_SLOTS,
  moveMealSlot,
  normalizeTimeOfDay,
  reindexMealSlots,
  removeMealSlot,
  setMealSlotCount,
  shiftTimeOfDay,
} from './mealSlots';

describe('mealSlots', () => {
  it('przenumerowuje indeksy po usunięciu środkowego slotu', () => {
    const next = removeMealSlot(DEFAULT_MEAL_SLOTS, 1);
    expect(next.map(slot => slot.index)).toEqual([0, 1, 2]);
    expect(next.map(slot => slot.nameKey)).toEqual([
      'meals.slot.breakfast',
      'meals.slot.snack',
      'meals.slot.dinner',
    ]);
  });

  it('nie usuwa ostatniego slotu', () => {
    const only = [{index: 0, nameKey: 'meals.slot.breakfast'}];
    expect(removeMealSlot(only, 0)).toEqual(only);
  });

  it('dodaje slot własny na końcu', () => {
    const next = addMealSlot(DEFAULT_MEAL_SLOTS);
    expect(next).toHaveLength(5);
    expect(next[4]).toEqual({
      index: 4,
      nameKey: CUSTOM_MEAL_SLOT_KEY,
    });
  });

  it('przenosi slot w górę i w dół z poprawnymi indeksami', () => {
    const up = moveMealSlot(DEFAULT_MEAL_SLOTS, 2, 0);
    expect(up.map(slot => slot.nameKey)).toEqual([
      'meals.slot.snack',
      'meals.slot.breakfast',
      'meals.slot.lunch',
      'meals.slot.dinner',
    ]);
    expect(up.map(slot => slot.index)).toEqual([0, 1, 2, 3]);
  });

  it('czyści puste customName przy przenumerowaniu i zachowuje godzinę', () => {
    expect(
      reindexMealSlots([
        {
          index: 3,
          nameKey: CUSTOM_MEAL_SLOT_KEY,
          customName: '  ',
          timeOfDay: '08:30',
        },
      ]),
    ).toEqual([
      {index: 0, nameKey: CUSTOM_MEAL_SLOT_KEY, timeOfDay: '08:30'},
    ]);
  });

  it('setMealSlotCount ustawia liczbę posiłków dziennie', () => {
    expect(setMealSlotCount(DEFAULT_MEAL_SLOTS, 2)).toHaveLength(2);
    expect(setMealSlotCount(DEFAULT_MEAL_SLOTS, 6)).toHaveLength(6);
    expect(setMealSlotCount(DEFAULT_MEAL_SLOTS, 0)).toHaveLength(1);
    expect(setMealSlotCount(DEFAULT_MEAL_SLOTS, 99)).toHaveLength(MAX_MEAL_SLOTS);
  });

  it('normalizeTimeOfDay akceptuje HH:mm', () => {
    expect(normalizeTimeOfDay('07:05')).toBe('07:05');
    expect(normalizeTimeOfDay('25:00')).toBeUndefined();
    expect(normalizeTimeOfDay(' 12:00 ')).toBe('12:00');
  });

  it('shiftTimeOfDay przesuwa o kwadranse i zawija dobę', () => {
    expect(shiftTimeOfDay('23:45', 15)).toBe('00:00');
    expect(shiftTimeOfDay('00:00', -15)).toBe('23:45');
  });

  it('compareMealSlots sortuje po godzinie, potem po index', () => {
    const lunch = {index: 0, nameKey: 'meals.slot.lunch', timeOfDay: '13:00'};
    const breakfast = {
      index: 1,
      nameKey: 'meals.slot.breakfast',
      timeOfDay: '08:00',
    };
    expect(compareMealSlots(breakfast, lunch)).toBeLessThan(0);
  });
});
