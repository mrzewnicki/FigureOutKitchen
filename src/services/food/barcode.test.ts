import {isValidEan, normalizeBarcode} from './barcode';

describe('barcode', () => {
  it('normalizuje do samych cyfr', () => {
    expect(normalizeBarcode('3017-6204-2200-3')).toBe('3017620422003');
  });

  it('akceptuje poprawne EAN-13', () => {
    expect(isValidEan('3017620422003')).toBe(true);
  });

  it('odrzuca złą sumę kontrolną', () => {
    expect(isValidEan('3017620422004')).toBe(false);
  });
});
