import {roundUpToPurchasable} from './purchasable';

describe('roundUpToPurchasable', () => {
  it('zaokrągla masę w górę do dziesięciu gramów', () => {
    const result = roundUpToPurchasable({amount: 137, unit: 'g'});

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.quantity).toEqual({amount: 140, unit: 'g'});
    expect(result.value.canonical).toEqual({amount: 140, unit: 'g'});
  });

  it('zaokrągla objętość w górę do dziesięciu mililitrów', () => {
    const result = roundUpToPurchasable({amount: 201, unit: 'ml'});

    expect(result.ok && result.value.quantity).toEqual({
      amount: 210,
      unit: 'ml',
    });
  });

  it('nie zmienia ilości już zaokrąglonej', () => {
    const result = roundUpToPurchasable({amount: 300, unit: 'g'});

    expect(result.ok && result.value.quantity.amount).toBe(300);
  });

  it('sztuki zaokrągla do pełnych sztuk', () => {
    const result = roundUpToPurchasable({amount: 2.1, unit: 'piece'});

    expect(result.ok && result.value.quantity).toEqual({
      amount: 3,
      unit: 'piece',
    });
  });

  it('liczy pełne opakowania, gdy produkt ma zdefiniowane opakowanie', () => {
    const result = roundUpToPurchasable(
      {amount: 1200, unit: 'g'},
      {package: {amount: 500, unit: 'g'}},
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.quantity).toEqual({amount: 3, unit: 'package'});
    expect(result.value.canonical).toEqual({amount: 1500, unit: 'g'});
  });

  it('dokładna wielokrotność opakowania nie dorzuca kolejnego', () => {
    const result = roundUpToPurchasable(
      {amount: 1000, unit: 'g'},
      {package: {amount: 500, unit: 'g'}},
    );

    expect(result.ok && result.value.quantity.amount).toBe(2);
  });

  it('przelicza opakowanie w innym rodzaju jednostki przez gęstość', () => {
    const result = roundUpToPurchasable(
      {amount: 300, unit: 'g'},
      {density: 1.03, package: {amount: 1, unit: 'l'}},
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.quantity).toEqual({amount: 1, unit: 'package'});
    expect(result.value.canonical.unit).toBe('ml');
    expect(result.value.canonical.amount).toBeCloseTo(1000);
  });

  it('zgłasza brak gęstości, gdy opakowania nie da się przeliczyć', () => {
    const result = roundUpToPurchasable(
      {amount: 300, unit: 'g'},
      {package: {amount: 1, unit: 'l'}},
    );

    expect(result).toEqual({ok: false, error: 'missing_density'});
  });

  it('brak braku nie generuje zakupu', () => {
    const result = roundUpToPurchasable({amount: 0, unit: 'g'});

    expect(result.ok && result.value.quantity.amount).toBe(0);
  });

  it('bardzo mały brak nadal oznacza jedno opakowanie', () => {
    const result = roundUpToPurchasable(
      {amount: 0.5, unit: 'g'},
      {package: {amount: 500, unit: 'g'}},
    );

    expect(result.ok && result.value.quantity.amount).toBe(1);
  });
});
