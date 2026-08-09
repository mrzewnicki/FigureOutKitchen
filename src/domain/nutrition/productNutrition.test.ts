import {Product} from '../types';
import {productNutrition} from './productNutrition';

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    name: 'Mleko 2%',
    nameNormalized: 'mleko 2',
    aliases: [],
    category: 'dairy',
    defaultUnit: 'ml',
    measurement: {density: 1.03},
    nutrition: {kcal: 50, protein: 3.4, fat: 2, carbs: 4.8},
    nutritionBasis: 'per_100ml',
    barcodes: [],
    source: {provider: 'user'},
    tags: [],
    allergens: [],
    isArchived: false,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
    schemaVersion: 1,
    ...overrides,
  };
}

describe('productNutrition', () => {
  it('skaluje wartości proporcjonalnie do ilości', () => {
    const result = productNutrition(product(), {amount: 250, unit: 'ml'});

    expect(result?.kcal).toBeCloseTo(125);
    expect(result?.protein).toBeCloseTo(8.5);
    expect(result?.carbs).toBeCloseTo(12);
  });

  it('przelicza masę na objętość przez gęstość', () => {
    const result = productNutrition(product(), {amount: 103, unit: 'g'});

    // 103 g / 1,03 = 100 ml, czyli dokładnie podstawa etykiety.
    expect(result?.kcal).toBeCloseTo(50);
  });

  it('zwraca undefined, gdy produkt nie ma wartości odżywczych', () => {
    const result = productNutrition(product({nutrition: undefined}), {
      amount: 100,
      unit: 'ml',
    });

    expect(result).toBeUndefined();
  });

  it('zwraca undefined, gdy brakuje danych do przeliczenia jednostki', () => {
    const flour = product({
      nutritionBasis: 'per_100g',
      measurement: {},
      nutrition: {kcal: 340},
      defaultUnit: 'g',
    });

    expect(productNutrition(flour, {amount: 2, unit: 'piece'})).toBeUndefined();
  });

  it('liczy sztuki przez gramaturę sztuki', () => {
    const roll = product({
      name: 'Bułka',
      nutritionBasis: 'per_100g',
      measurement: {piece: {grams: 60}},
      nutrition: {kcal: 250, protein: 8},
      defaultUnit: 'piece',
    });

    const result = productNutrition(roll, {amount: 2, unit: 'piece'});

    expect(result?.kcal).toBeCloseTo(300);
    expect(result?.protein).toBeCloseTo(9.6);
  });

  it('zero jest poprawną ilością i daje zerowe wartości', () => {
    const result = productNutrition(product(), {amount: 0, unit: 'ml'});

    expect(result?.kcal).toBe(0);
  });

  it('nie dopisuje pól, których produkt nie ma', () => {
    const result = productNutrition(product(), {amount: 100, unit: 'ml'});

    expect(result).not.toHaveProperty('fiber');
    expect(result).not.toHaveProperty('salt');
  });

  it('skaluje mikroskładniki', () => {
    const enriched = product({
      nutrition: {kcal: 50, micro: {calcium: 120}},
    });

    const result = productNutrition(enriched, {amount: 200, unit: 'ml'});

    expect(result?.micro?.calcium).toBeCloseTo(240);
  });
});
