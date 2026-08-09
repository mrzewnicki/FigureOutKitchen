import {productNutrition} from './productNutrition';
import {Product} from '../types';

/**
 * Regresja 4.2 / 4.5: po zamianie składnika wartości odżywcze pochodzą
 * wyłącznie z danych produktu / silnika domenowego — nie z odpowiedzi AI.
 */
describe('nutrition after substitution', () => {
  it('uses product facts, ignoring any AI-like numbers in a parallel payload', () => {
    const substituteProduct: Product = {
      id: 'p-yogurt',
      name: 'Jogurt grecki',
      nameNormalized: 'jogurt grecki',
      aliases: [],
      category: 'dairy',
      defaultUnit: 'g',
      measurement: {},
      nutrition: {kcal: 97, protein: 9, fat: 5, carbs: 3.6},
      nutritionBasis: 'per_100g',
      barcodes: [],
      source: {provider: 'user'},
      tags: [],
      allergens: [],
      isArchived: false,
      createdAt: new Date(0),
      updatedAt: new Date(0),
      schemaVersion: 1,
    };

    // Symulacja „odpowiedzi AI” z liczbami — aplikacja ich nie czyta.
    const aiPayload = {
      substitutes: [
        {
          name: 'Jogurt grecki',
          ratio: '1:1',
          reason: '…',
          kcal: 9999,
          protein: 999,
        },
      ],
    };

    const facts = productNutrition(substituteProduct, {
      amount: 100,
      unit: 'g',
    });

    expect(facts?.kcal).toBe(97);
    expect(facts?.kcal).not.toBe(aiPayload.substitutes[0]?.kcal);
    expect(facts?.protein).toBe(9);
    expect(facts?.protein).not.toBe(aiPayload.substitutes[0]?.protein);
  });
});
