import {Product} from '@/domain/types';

import {findProductByBarcode} from './findByBarcode';

function product(
  partial: Pick<Product, 'id' | 'name' | 'barcodes'>,
): Product {
  return {
    id: partial.id,
    name: partial.name,
    nameNormalized: partial.name.toLowerCase(),
    aliases: [],
    category: 'other',
    defaultUnit: 'g',
    measurement: {},
    nutritionBasis: 'per_100g',
    barcodes: partial.barcodes,
    source: {provider: 'user'},
    tags: [],
    allergens: [],
    isArchived: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    schemaVersion: 1,
  };
}

describe('findProductByBarcode', () => {
  const catalog = [
    product({id: 'a', name: 'Mleko', barcodes: ['590123', '590999']}),
    product({id: 'b', name: 'Chleb', barcodes: ['111']}),
  ];

  it('zwraca produkt z pasującym kodem', () => {
    expect(findProductByBarcode(catalog, '590123')?.id).toBe('a');
    expect(findProductByBarcode(catalog, '111')?.id).toBe('b');
  });

  it('ignoruje puste / nieznane kody', () => {
    expect(findProductByBarcode(catalog, '')).toBeUndefined();
    expect(findProductByBarcode(catalog, '  ')).toBeUndefined();
    expect(findProductByBarcode(catalog, '000')).toBeUndefined();
  });
});
