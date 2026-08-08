import {Result} from '../result';
import {ProductMeasurement} from '../types';
import {convert, fromCanonical, scaleQuantity, toCanonical} from './convert';

const flour: ProductMeasurement = {
  density: 0.6,
  package: {amount: 1, unit: 'kg'},
};

const roll: ProductMeasurement = {
  piece: {grams: 60, label: 'bułka'},
};

const milk: ProductMeasurement = {
  density: 1.03,
  package: {amount: 1, unit: 'l'},
};

function expectOk<T, E>(
  result: Result<T, E>,
): asserts result is {ok: true; value: T} {
  if (!result.ok) {
    throw new Error(`Oczekiwano sukcesu, otrzymano błąd: ${String(result.error)}`);
  }
}

describe('toCanonical', () => {
  it('sprowadza masę do gramów', () => {
    const result = toCanonical({amount: 2, unit: 'kg'});
    expectOk(result);
    expect(result.value).toEqual({amount: 2000, unit: 'g'});
  });

  it('sprowadza miligramy do gramów', () => {
    const result = toCanonical({amount: 1500, unit: 'mg'});
    expectOk(result);
    expect(result.value.amount).toBeCloseTo(1.5, 10);
    expect(result.value.unit).toBe('g');
  });

  it('sprowadza objętość do mililitrów', () => {
    const result = toCanonical({amount: 1.5, unit: 'l'});
    expectOk(result);
    expect(result.value).toEqual({amount: 1500, unit: 'ml'});
  });

  it('zostawia sztuki bez zmiany rodzaju', () => {
    const result = toCanonical({amount: 3, unit: 'piece'});
    expectOk(result);
    expect(result.value).toEqual({amount: 3, unit: 'piece'});
  });

  it('nie zmienia rodzaju nawet gdy produkt ma gęstość', () => {
    const result = toCanonical({amount: 250, unit: 'ml'}, flour);
    expectOk(result);
    expect(result.value.unit).toBe('ml');
  });

  it('odmawia przeliczenia opakowania bez definicji', () => {
    const result = toCanonical({amount: 1, unit: 'package'}, roll);
    expect(result).toEqual({ok: false, error: 'missing_package_size'});
  });

  it('przelicza opakowanie wg definicji produktu', () => {
    const result = toCanonical({amount: 2, unit: 'package'}, flour);
    expectOk(result);
    expect(result.value).toEqual({amount: 2000, unit: 'g'});
  });

  it('odrzuca definicję opakowania wyrażoną w opakowaniach', () => {
    const result = toCanonical(
      {amount: 1, unit: 'package'},
      {package: {amount: 2, unit: 'package'}},
    );
    expect(result).toEqual({ok: false, error: 'invalid_package_definition'});
  });

  it('dopuszcza zero', () => {
    const result = toCanonical({amount: 0, unit: 'g'});
    expectOk(result);
    expect(result.value.amount).toBe(0);
  });

  it('odrzuca ilość ujemną', () => {
    expect(toCanonical({amount: -1, unit: 'g'})).toEqual({
      ok: false,
      error: 'negative_amount',
    });
  });

  it('odrzuca wartości nieliczbowe', () => {
    expect(toCanonical({amount: Number.NaN, unit: 'g'})).toEqual({
      ok: false,
      error: 'invalid_amount',
    });
    expect(toCanonical({amount: Number.POSITIVE_INFINITY, unit: 'g'})).toEqual({
      ok: false,
      error: 'invalid_amount',
    });
  });

  it('radzi sobie z bardzo dużymi liczbami', () => {
    const result = toCanonical({amount: 1e12, unit: 'kg'});
    expectOk(result);
    expect(Number.isFinite(result.value.amount)).toBe(true);
    expect(result.value.amount).toBe(1e15);
  });
});

describe('convert', () => {
  it('zwraca tę samą ilość dla tej samej jednostki', () => {
    const result = convert({amount: 100, unit: 'g'}, 'g');
    expectOk(result);
    expect(result.value).toEqual({amount: 100, unit: 'g'});
  });

  it('przelicza objętość na masę przez gęstość', () => {
    const result = convert({amount: 1000, unit: 'ml'}, 'g', milk);
    expectOk(result);
    expect(result.value.amount).toBeCloseTo(1030, 6);
  });

  it('przelicza masę na objętość przez gęstość', () => {
    const result = convert({amount: 600, unit: 'g'}, 'ml', flour);
    expectOk(result);
    expect(result.value.amount).toBeCloseTo(1000, 6);
  });

  it('odmawia przeliczenia masa ⇄ objętość bez gęstości', () => {
    expect(convert({amount: 100, unit: 'g'}, 'ml', roll)).toEqual({
      ok: false,
      error: 'missing_density',
    });
  });

  it('przelicza sztuki na gramy przez gramaturę sztuki', () => {
    const result = convert({amount: 2, unit: 'piece'}, 'g', roll);
    expectOk(result);
    expect(result.value.amount).toBe(120);
  });

  it('dopuszcza ułamkowy wynik przy masa → sztuki', () => {
    const result = convert({amount: 150, unit: 'g'}, 'piece', roll);
    expectOk(result);
    expect(result.value.amount).toBe(2.5);
  });

  it('odmawia przeliczenia sztuk bez gramatury', () => {
    expect(convert({amount: 2, unit: 'piece'}, 'g', flour)).toEqual({
      ok: false,
      error: 'missing_piece_grams',
    });
  });

  it('przelicza sztuki na objętość przez masę', () => {
    const result = convert({amount: 1, unit: 'piece'}, 'ml', {
      piece: {grams: 60},
      density: 0.6,
    });
    expectOk(result);
    expect(result.value.amount).toBeCloseTo(100, 6);
  });
});

describe('fromCanonical', () => {
  it('przelicza gramy na kilogramy', () => {
    const result = fromCanonical({amount: 2500, unit: 'g'}, 'kg');
    expectOk(result);
    expect(result.value).toEqual({amount: 2.5, unit: 'kg'});
  });

  it('przelicza stan na opakowania', () => {
    const result = fromCanonical({amount: 2000, unit: 'g'}, 'package', flour);
    expectOk(result);
    expect(result.value.amount).toBeCloseTo(2, 10);
    expect(result.value.unit).toBe('package');
  });

  it('odmawia przeliczenia na opakowania bez definicji', () => {
    expect(fromCanonical({amount: 100, unit: 'g'}, 'package', roll)).toEqual({
      ok: false,
      error: 'missing_package_size',
    });
  });

  it('przelicza gramy na sztuki', () => {
    const result = fromCanonical({amount: 180, unit: 'g'}, 'piece', roll);
    expectOk(result);
    expect(result.value.amount).toBe(3);
  });
});

describe('scaleQuantity', () => {
  it('skaluje ilość zachowując jednostkę', () => {
    expect(scaleQuantity({amount: 200, unit: 'g'}, 1.5)).toEqual({
      amount: 300,
      unit: 'g',
    });
  });
});
