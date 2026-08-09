import {ProductDraft} from '@/domain/types';

import {decodeProduct, encodeProductDraft} from './productCodec';

const timestamp = (isoString: string) => ({
  toDate: () => new Date(isoString),
});

const validDocument = {
  name: 'Śmietana 18%',
  nameNormalized: 'smietana 18',
  aliases: ['Kwaśna śmietana'],
  category: 'dairy',
  defaultUnit: 'ml',
  measurement: {density: 1.01, package: {amount: 200, unit: 'ml'}},
  nutrition: {kcal: 166, protein: 2.4, fat: 18, carbs: 3.4},
  nutritionBasis: 'per_100ml',
  barcodes: ['5900512300016'],
  source: {provider: 'user'},
  tags: [],
  allergens: [],
  isArchived: false,
  createdAt: timestamp('2026-03-01T10:00:00Z'),
  updatedAt: timestamp('2026-03-02T11:00:00Z'),
  schemaVersion: 1,
};

describe('decodeProduct', () => {
  it('zamienia znaczniki czasu Firestore na daty', () => {
    const result = decodeProduct('abc', validDocument);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.id).toBe('abc');
      expect(result.value.createdAt).toEqual(new Date('2026-03-01T10:00:00Z'));
      expect(result.value.updatedAt).toEqual(new Date('2026-03-02T11:00:00Z'));
    }
  });

  it('uzupełnia brakujące listy wartościami domyślnymi', () => {
    const {aliases, barcodes, tags, allergens, measurement, isArchived, ...rest} =
      validDocument;
    void aliases;
    void barcodes;
    void tags;
    void allergens;
    void measurement;
    void isArchived;

    const result = decodeProduct('abc', rest);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.aliases).toEqual([]);
      expect(result.value.barcodes).toEqual([]);
      expect(result.value.tags).toEqual([]);
      expect(result.value.allergens).toEqual([]);
      expect(result.value.measurement).toEqual({});
      expect(result.value.isArchived).toBe(false);
    }
  });

  it('odrzuca dokument bez nazwy', () => {
    const result = decodeProduct('abc', {...validDocument, name: ''});
    expect(result.ok).toBe(false);
  });

  it('odrzuca nieznaną kategorię', () => {
    const result = decodeProduct('abc', {
      ...validDocument,
      category: 'kosmetyki',
    });
    expect(result.ok).toBe(false);
  });

  it('odrzuca ujemne wartości odżywcze', () => {
    const result = decodeProduct('abc', {
      ...validDocument,
      nutrition: {kcal: -10},
    });
    expect(result.ok).toBe(false);
  });

  it('odrzuca dokument bez znaczników czasu', () => {
    const {createdAt, ...rest} = validDocument;
    void createdAt;
    expect(decodeProduct('abc', rest).ok).toBe(false);
  });

  it('odrzuca wartość, która nie jest obiektem', () => {
    expect(decodeProduct('abc', 'produkt').ok).toBe(false);
    expect(decodeProduct('abc', null).ok).toBe(false);
  });
});

describe('encodeProductDraft', () => {
  const draft: ProductDraft = {
    name: '  Mąka pszenna  ',
    aliases: [' Mąka ', ''],
    category: 'baking',
    defaultUnit: 'g',
    measurement: {density: 0.6},
    nutritionBasis: 'per_100g',
    barcodes: [],
    source: {provider: 'user'},
    tags: [],
    allergens: [],
    isArchived: false,
  };

  const updatedAt = new Date('2026-03-05T09:00:00Z');

  it('wylicza nazwę znormalizowaną z nazwy wyświetlanej', () => {
    const encoded = encodeProductDraft(draft, {updatedAt});
    expect(encoded.name).toBe('Mąka pszenna');
    expect(encoded.nameNormalized).toBe('maka pszenna');
  });

  it('przycina aliasy i usuwa puste', () => {
    const encoded = encodeProductDraft(draft, {updatedAt});
    expect(encoded.aliases).toEqual(['Mąka']);
  });

  it('nie zapisuje pól bez wartości', () => {
    const encoded = encodeProductDraft(draft, {updatedAt});
    expect('brand' in encoded).toBe(false);
    expect('notes' in encoded).toBe(false);
    expect('nutrition' in encoded).toBe(false);
  });

  it('dodaje createdAt tylko przy tworzeniu', () => {
    const created = encodeProductDraft(draft, {
      createdAt: updatedAt,
      updatedAt,
    });
    expect(created.createdAt).toEqual(updatedAt);
    expect('createdAt' in encodeProductDraft(draft, {updatedAt})).toBe(false);
  });

  it('zapisuje wersję schematu', () => {
    expect(encodeProductDraft(draft, {updatedAt}).schemaVersion).toBe(1);
  });
});
