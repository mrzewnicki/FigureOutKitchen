import fixture from '../fixtures/off-nutella.json';
import {mapOpenFoodFactsProduct} from './mapOpenFoodFacts';

describe('mapOpenFoodFactsProduct', () => {
  it('mapuje Nutella z fixtures: sodium g→mg i confidence', () => {
    const mapped = mapOpenFoodFactsProduct(
      '3017620422003',
      fixture.product as Record<string, unknown>,
    );

    expect(mapped).toBeDefined();
    expect(mapped?.draft.name).toBe('Nutella');
    expect(mapped?.draft.brand).toBe('Ferrero');
    expect(mapped?.draft.barcodes).toEqual(['3017620422003']);
    expect(mapped?.draft.nutrition?.kcal).toBe(539);
    expect(mapped?.draft.nutrition?.sodium).toBeCloseTo(42.8);
    expect(mapped?.draft.source.provider).toBe('off');
    expect(mapped?.draft.source.license).toBe('ODbL');
    expect(mapped?.draft.source.confidence).toBe('high');
  });

  it('ustawia confidence low przy niepełnych nutrimentach', () => {
    const mapped = mapOpenFoodFactsProduct('123', {
      product_name: 'Test',
      nutriments: {proteins_100g: 1},
    });
    expect(mapped?.draft.source.confidence).toBe('low');
  });

  it('zwraca undefined bez nazwy', () => {
    expect(mapOpenFoodFactsProduct('1', {nutriments: {}})).toBeUndefined();
  });
});
