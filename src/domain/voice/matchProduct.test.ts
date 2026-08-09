import type {Product} from '../types';
import {matchProduct} from './matchProduct';

function product(
  partial: Pick<Product, 'id' | 'name' | 'nameNormalized' | 'aliases'>,
): Product {
  return {
    brand: undefined,
    category: 'other',
    defaultUnit: 'g',
    measurement: {},
    nutritionBasis: 'per_100g',
    barcodes: [],
    source: {provider: 'user'},
    tags: [],
    allergens: [],
    isArchived: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    schemaVersion: 1,
    ...partial,
  };
}

const catalog: Product[] = [
  product({
    id: '1',
    name: 'Mleko',
    nameNormalized: 'mleko',
    aliases: [],
  }),
  product({
    id: '2',
    name: 'Mąka pszenna',
    nameNormalized: 'maka pszenna',
    aliases: ['mąka'],
  }),
  product({
    id: '3',
    name: 'Śmietana 18%',
    nameNormalized: 'smietana 18',
    aliases: ['Kwaśna śmietana'],
  }),
  product({
    id: '4',
    name: 'Masło',
    nameNormalized: 'maslo',
    aliases: [],
  }),
];

describe('matchProduct', () => {
  it('zwraca puste dla pustego zapytania', () => {
    expect(matchProduct('  ', catalog)).toEqual({matches: []});
  });

  it('dopasowuje dokładną nameNormalized', () => {
    const {matches} = matchProduct('mleko', catalog);
    expect(matches.map(item => item.id)).toEqual(['1']);
  });

  it('dopasowuje po aliasie', () => {
    const {matches} = matchProduct('kwaśna śmietana', catalog);
    expect(matches.map(item => item.id)).toEqual(['3']);
  });

  it('toleruje literówkę Levenshtein ≤ 2 dla słów ≥ 5 znaków', () => {
    // smietana → smietna (distance 1) — słowo w nazwie
    const {matches} = matchProduct('smietna', catalog);
    expect(matches.some(item => item.id === '3')).toBe(true);
  });

  it('nie stosuje fuzzy dla krótkich słów', () => {
    // „sok" vs „sos" — nie ma w katalogu, ale „maslo" vs krótkie nie powinno
    // łapać przypadkowych 4-literowych
    const {matches} = matchProduct('mak', catalog);
    expect(matches.every(item => item.id !== '4')).toBe(true);
  });

  it('dopasowuje fragment nazwy wielowyrazowej', () => {
    const {matches} = matchProduct('mąka', catalog);
    expect(matches.map(item => item.id)).toContain('2');
  });
});
