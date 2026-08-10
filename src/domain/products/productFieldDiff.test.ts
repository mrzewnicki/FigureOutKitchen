import {diffProductFields} from './productFieldDiff';

describe('diffProductFields', () => {
  it('omits fields missing from scanned', () => {
    expect(diffProductFields({name: 'Mleko', brand: 'Łaciate'}, {})).toEqual([]);
  });

  it('marks new fields when current is empty', () => {
    const diffs = diffProductFields(
      {},
      {name: 'Śmietana 18%', brand: 'Łaciate', packageAmount: 200},
    );
    expect(diffs).toEqual([
      {field: 'name', status: 'new', newValue: 'Śmietana 18%'},
      {field: 'brand', status: 'new', newValue: 'Łaciate'},
      {field: 'packageAmount', status: 'new', newValue: 200},
    ]);
  });

  it('omits identical text after normalization', () => {
    const diffs = diffProductFields(
      {name: '  Śmietana   18% ', brand: 'ŁACIATE'},
      {name: 'śmietana 18%', brand: 'łaciate'},
    );
    expect(diffs).toEqual([]);
  });

  it('reports changed text with original values', () => {
    const diffs = diffProductFields(
      {name: 'Śmietana 12%'},
      {name: 'Śmietana 18%'},
    );
    expect(diffs).toEqual([
      {
        field: 'name',
        status: 'changed',
        previousValue: 'Śmietana 12%',
        newValue: 'Śmietana 18%',
      },
    ]);
  });

  it('compares numbers rounded to one decimal', () => {
    expect(
      diffProductFields(
        {nutrition: {protein: 2.54}},
        {nutrition: {protein: 2.5}},
      ),
    ).toEqual([]);

    expect(
      diffProductFields(
        {nutrition: {protein: 2.5}},
        {nutrition: {protein: 3.1}},
      ),
    ).toEqual([
      {
        field: 'nutrition.protein',
        status: 'changed',
        previousValue: 2.5,
        newValue: 3.1,
      },
    ]);
  });

  it('compares allergens as order-insensitive sets', () => {
    expect(
      diffProductFields(
        {allergens: ['Milk', 'gluten']},
        {allergens: ['gluten', 'milk']},
      ),
    ).toEqual([]);

    expect(
      diffProductFields(
        {allergens: ['milk']},
        {allergens: ['milk', 'nuts']},
      ),
    ).toEqual([
      {
        field: 'allergens',
        status: 'changed',
        previousValue: ['milk'],
        newValue: ['milk', 'nuts'],
      },
    ]);
  });

  it('ignores empty allergen list without previous value', () => {
    expect(diffProductFields({}, {allergens: []})).toEqual([]);
  });

  it('diffs nutrition micro keys independently', () => {
    const diffs = diffProductFields(
      {nutrition: {micro: {calcium: 80, iron: 1}}},
      {nutrition: {micro: {calcium: 80, iron: 2, 'vitamin-c': 10}}},
    );
    expect(diffs).toEqual([
      {
        field: 'nutrition.micro.iron',
        status: 'changed',
        previousValue: 1,
        newValue: 2,
      },
      {
        field: 'nutrition.micro.vitamin-c',
        status: 'new',
        newValue: 10,
      },
    ]);
  });

  it('diffs package unit and nutrition basis', () => {
    const diffs = diffProductFields(
      {packageUnit: 'g', nutritionBasis: 'per_100g'},
      {packageUnit: 'ml', nutritionBasis: 'per_100ml'},
    );
    expect(diffs).toEqual([
      {
        field: 'nutritionBasis',
        status: 'changed',
        previousValue: 'per_100g',
        newValue: 'per_100ml',
      },
      {
        field: 'packageUnit',
        status: 'changed',
        previousValue: 'g',
        newValue: 'ml',
      },
    ]);
  });
});
