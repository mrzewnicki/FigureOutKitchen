import {formatDecimalInput, parseDecimal} from './parseNumber';

describe('parseDecimal', () => {
  it('przyjmuje przecinek jako separator dziesiętny', () => {
    expect(parseDecimal('1,5')).toBe(1.5);
  });

  it('przyjmuje kropkę', () => {
    expect(parseDecimal('1.5')).toBe(1.5);
  });

  it('ignoruje spacje, także jako separator tysięcy', () => {
    expect(parseDecimal(' 2 ')).toBe(2);
    expect(parseDecimal('1 000')).toBe(1000);
  });

  it('przyjmuje zero i liczby całkowite', () => {
    expect(parseDecimal('0')).toBe(0);
    expect(parseDecimal('250')).toBe(250);
  });

  it('przyjmuje zapis bez zera wiodącego', () => {
    expect(parseDecimal(',5')).toBe(0.5);
  });

  it('odrzuca tekst pusty', () => {
    expect(parseDecimal('')).toBeUndefined();
    expect(parseDecimal('   ')).toBeUndefined();
  });

  it('odrzuca tekst niebędący liczbą', () => {
    expect(parseDecimal('abc')).toBeUndefined();
    expect(parseDecimal('2kg')).toBeUndefined();
  });

  it('odrzuca zapis niejednoznaczny', () => {
    expect(parseDecimal('1,5,5')).toBeUndefined();
    expect(parseDecimal('.')).toBeUndefined();
    expect(parseDecimal('-')).toBeUndefined();
  });

  it('przyjmuje liczbę ujemną — ocena sensu należy do wywołującego', () => {
    expect(parseDecimal('-3')).toBe(-3);
  });
});

describe('formatDecimalInput', () => {
  it('używa przecinka', () => {
    expect(formatDecimalInput(1.5)).toBe('1,5');
  });

  it('nie dodaje zbędnych zer', () => {
    expect(formatDecimalInput(2)).toBe('2');
  });

  it('obcina nadmiarową precyzję', () => {
    expect(formatDecimalInput(1.23456)).toBe('1,235');
  });

  it('zwraca pusty tekst dla wartości nieliczbowej', () => {
    expect(formatDecimalInput(Number.NaN)).toBe('');
  });
});
