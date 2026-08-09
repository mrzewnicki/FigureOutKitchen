import {PlannedMealDraft} from '@/domain/types';

import {
  decodePlannedMeal,
  encodePlannedMealDraft,
} from './plannedMealCodec';

const timestamp = {
  toDate: () => new Date('2026-08-09T08:00:00Z'),
};

function rawMeal(overrides: Record<string, unknown> = {}) {
  return {
    date: '2026-08-10',
    slotIndex: 0,
    status: 'planned',
    createdAt: timestamp,
    updatedAt: timestamp,
    schemaVersion: 1,
    ...overrides,
  };
}

describe('decodePlannedMeal', () => {
  it('uzupełnia wpisy i zamienia znaczniki czasu na Date', () => {
    const result = decodePlannedMeal('m1', rawMeal());

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.id).toBe('m1');
    expect(result.value.entries).toEqual([]);
    expect(result.value.status).toBe('planned');
    expect(result.value.createdAt).toBeInstanceOf(Date);
  });

  it('czyta wpisy przepisu i produktu', () => {
    const result = decodePlannedMeal(
      'm1',
      rawMeal({
        entries: [
          {
            id: 'e1',
            type: 'recipe',
            refId: 'r1',
            servings: 2,
          },
          {
            id: 'e2',
            type: 'product',
            refId: 'p1',
            quantity: {amount: 1, unit: 'piece'},
            fromLeftoverOfMealId: 'm0',
          },
        ],
      }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.entries).toHaveLength(2);
    expect(result.value.entries[0]?.servings).toBe(2);
    expect(result.value.entries[1]?.fromLeftoverOfMealId).toBe('m0');
  });

  it('odrzuca niepoprawną datę', () => {
    const result = decodePlannedMeal('m1', rawMeal({date: '10-08-2026'}));
    expect(result.ok).toBe(false);
  });
});

describe('encodePlannedMealDraft', () => {
  it('zapisuje szkic bez pustej notatki', () => {
    const draft: PlannedMealDraft = {
      date: '2026-08-10',
      slotIndex: 1,
      entries: [],
      status: 'skipped',
      note: '   ',
    };

    expect(
      encodePlannedMealDraft(draft, {
        createdAt: new Date('2026-08-09T08:00:00Z'),
        updatedAt: new Date('2026-08-09T09:00:00Z'),
      }),
    ).toEqual({
      date: '2026-08-10',
      slotIndex: 1,
      entries: [],
      status: 'skipped',
      createdAt: new Date('2026-08-09T08:00:00Z'),
      updatedAt: new Date('2026-08-09T09:00:00Z'),
      schemaVersion: 1,
    });
  });
});
