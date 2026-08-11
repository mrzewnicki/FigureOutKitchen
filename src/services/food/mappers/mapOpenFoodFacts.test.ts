import fixture from '../fixtures/off-nutella.json';
import {mapOpenFoodFactsProduct, mapPackage} from './mapOpenFoodFacts';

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
    expect(mapped?.draft.nutrition?.micro?.calcium).toBe(107);
    expect(mapped?.draft.nutrition?.micro?.iron).toBe(2.1);
    expect(mapped?.draft.measurement.package).toEqual({amount: 400, unit: 'g'});
    expect(mapped?.draft.allergens).toEqual(['milk', 'nuts', 'soybeans']);
    expect(mapped?.draft.ingredientsText).toContain('orzechy laskowe');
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

  it('używa marki / kodu gdy brak nazwy zamiast fail', () => {
    const byBrand = mapOpenFoodFactsProduct('5901234123457', {
      brands: 'Lubella',
      nutriments: {},
    });
    expect(byBrand?.draft.name).toBe('Lubella');
    expect(byBrand?.draft.source.confidence).toBe('low');

    const byCode = mapOpenFoodFactsProduct('5901234123457', {nutriments: {}});
    expect(byCode?.draft.name).toBe('5901234123457');
    expect(byCode?.draft.source.confidence).toBe('low');
  });

  it('mapuje paprykę Kamis jako przyprawy, nie napój (tag rodzica OFF)', () => {
    const mapped = mapOpenFoodFactsProduct('5900085012345', {
      product_name: 'Papryka słodka',
      brands: 'Kamis',
      categories_tags: [
        'en:plant-based-foods-and-beverages',
        'en:plant-based-foods',
        'en:condiments',
        'en:spices',
        'en:paprika',
      ],
      nutriments: {},
    });
    expect(mapped?.draft.category).toBe('spices_herbs');
  });

  it('nie klasyfikuje rodzica plant-based-foods-and-beverages jako napój', () => {
    const mapped = mapOpenFoodFactsProduct('1', {
      product_name: 'Fasola',
      categories_tags: [
        'en:plant-based-foods-and-beverages',
        'en:plant-based-foods',
        'en:legumes',
      ],
      nutriments: {},
    });
    expect(mapped?.draft.category).not.toBe('beverages');
  });

  it('rozpoznaje napój po konkretnym tagu en:beverages', () => {
    const mapped = mapOpenFoodFactsProduct('2', {
      product_name: 'Sok jabłkowy',
      categories_tags: [
        'en:plant-based-foods-and-beverages',
        'en:beverages',
        'en:juices',
      ],
      nutriments: {},
    });
    expect(mapped?.draft.category).toBe('beverages');
  });
});

describe('mapPackage', () => {
  it('preferuje product_quantity + unit', () => {
    expect(
      mapPackage({
        product_quantity: 250,
        product_quantity_unit: 'ml',
        quantity: '1 l',
      }),
    ).toEqual({amount: 250, unit: 'ml'});
  });

  it('parsuje quantity string z przecinkiem', () => {
    expect(mapPackage({quantity: '1,5 l'})).toEqual({amount: 1.5, unit: 'l'});
  });

  it('przelicza cl na ml', () => {
    expect(mapPackage({quantity: '33 cl'})).toEqual({amount: 330, unit: 'ml'});
  });
});
