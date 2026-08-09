import {mapUsdaFood} from './mapUsda';

describe('mapUsdaFood', () => {
  it('maps nutrientNumber and keeps English name in aliases', () => {
    const mapped = mapUsdaFood({
      fdcId: 171705,
      description: 'Butter, stick, salted',
      foodNutrients: [
        {nutrientNumber: '208', amount: 717},
        {nutrientNumber: '203', amount: 0.85},
        {nutrientNumber: '204', amount: 81.1},
        {nutrientNumber: '205', amount: 0.06},
        {nutrientNumber: '307', amount: 643},
      ],
    });

    expect(mapped?.externalId).toBe('171705');
    expect(mapped?.draft.name).toBe('Butter, stick, salted');
    expect(mapped?.draft.aliases).toContain('Butter, stick, salted');
    expect(mapped?.draft.nutrition?.kcal).toBe(717);
    expect(mapped?.draft.nutrition?.sodium).toBe(643);
    expect(mapped?.draft.source.provider).toBe('usda');
  });
});
