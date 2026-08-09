import {cloneMealDraft, draftsForCopiedDay, draftsForShiftedRange} from './copyPlan';
import {Id, PlannedMeal} from '../types';

function meal(
  overrides: Partial<PlannedMeal> & Pick<PlannedMeal, 'id' | 'date'>,
): PlannedMeal {
  return {
    slotIndex: 0,
    status: 'planned',
    entries: [
      {
        id: 'e1',
        type: 'product',
        refId: 'p1',
        quantity: {amount: 1, unit: 'piece'},
        fromLeftoverOfMealId: 'source',
      },
    ],
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    schemaVersion: 1,
    ...overrides,
  };
}

describe('copyPlan', () => {
  it('cloneMealDraft czyści leftover i ustawia planned', () => {
    const draft = cloneMealDraft(
      meal({id: 'm1', date: '2026-08-03', status: 'cooked'}),
      {date: '2026-08-10'},
      () => 'new-entry' as Id,
    );

    expect(draft.status).toBe('planned');
    expect(draft.date).toBe('2026-08-10');
    expect(draft.entries[0]?.fromLeftoverOfMealId).toBeUndefined();
    expect(draft.entries[0]?.id).toBe('new-entry');
  });

  it('draftsForCopiedDay przenosi tylko wybrany dzień', () => {
    const drafts = draftsForCopiedDay(
      [
        meal({id: 'a', date: '2026-08-03'}),
        meal({id: 'b', date: '2026-08-04'}),
      ],
      '2026-08-03',
      '2026-08-10',
      () => 'e' as Id,
    );

    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.date).toBe('2026-08-10');
  });

  it('draftsForShiftedRange kopiuje tydzień o offset', () => {
    const week = [
      '2026-08-03',
      '2026-08-04',
      '2026-08-05',
      '2026-08-06',
      '2026-08-07',
      '2026-08-08',
      '2026-08-09',
    ] as const;

    const drafts = draftsForShiftedRange(
      [meal({id: 'a', date: '2026-08-03'}), meal({id: 'b', date: '2026-08-10'})],
      week,
      7,
      () => 'e' as Id,
    );

    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.date).toBe('2026-08-10');
  });
});
