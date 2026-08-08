import {InventoryItem, ProductMeasurement} from '../types';
import {sortFefo, stockByProduct} from './stock';

function batch(overrides: Partial<InventoryItem> & {id: string}): InventoryItem {
  return {
    productId: 'p1',
    quantity: {amount: 1, unit: 'g'},
    canonical: {amount: 1, unit: 'g'},
    addedAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
    schemaVersion: 1,
    ...overrides,
  };
}

describe('sortFefo', () => {
  it('zdejmuje najpierw partię z najbliższym terminem', () => {
    const order = sortFefo([
      batch({id: 'b1', expiryDate: '2026-03-20'}),
      batch({id: 'b2', expiryDate: '2026-03-10'}),
      batch({id: 'b3', expiryDate: '2026-03-15'}),
    ]);
    expect(order.map(item => item.id)).toEqual(['b2', 'b3', 'b1']);
  });

  it('partie bez terminu idą po tych z terminem', () => {
    const order = sortFefo([
      batch({id: 'noDate'}),
      batch({id: 'dated', expiryDate: '2026-12-31'}),
    ]);
    expect(order.map(item => item.id)).toEqual(['dated', 'noDate']);
  });

  it('przy braku terminów decyduje wiek partii', () => {
    const order = sortFefo([
      batch({id: 'newer', addedAt: new Date('2026-02-01T10:00:00Z')}),
      batch({id: 'older', addedAt: new Date('2026-01-01T10:00:00Z')}),
    ]);
    expect(order.map(item => item.id)).toEqual(['older', 'newer']);
  });

  it('przy równych terminach decyduje wiek partii', () => {
    const order = sortFefo([
      batch({
        id: 'newer',
        expiryDate: '2026-03-10',
        addedAt: new Date('2026-02-01T10:00:00Z'),
      }),
      batch({
        id: 'older',
        expiryDate: '2026-03-10',
        addedAt: new Date('2026-01-01T10:00:00Z'),
      }),
    ]);
    expect(order.map(item => item.id)).toEqual(['older', 'newer']);
  });

  it('nie modyfikuje wejścia', () => {
    const input = [
      batch({id: 'b1', expiryDate: '2026-03-20'}),
      batch({id: 'b2', expiryDate: '2026-03-10'}),
    ];
    sortFefo(input);
    expect(input.map(item => item.id)).toEqual(['b1', 'b2']);
  });
});

describe('stockByProduct', () => {
  const noContext = () => undefined;

  it('sumuje partie tego samego produktu', () => {
    const stock = stockByProduct(
      [
        batch({id: 'b1', canonical: {amount: 500, unit: 'g'}}),
        batch({id: 'b2', canonical: {amount: 250, unit: 'g'}}),
      ],
      noContext,
    );
    expect(stock.get('p1')?.canonical).toEqual({amount: 750, unit: 'g'});
  });

  it('rozdziela produkty', () => {
    const stock = stockByProduct(
      [
        batch({id: 'b1', productId: 'p1', canonical: {amount: 100, unit: 'g'}}),
        batch({id: 'b2', productId: 'p2', canonical: {amount: 200, unit: 'g'}}),
      ],
      noContext,
    );
    expect(stock.size).toBe(2);
    expect(stock.get('p2')?.canonical.amount).toBe(200);
  });

  it('podaje najbliższy termin ważności', () => {
    const stock = stockByProduct(
      [
        batch({id: 'b1', expiryDate: '2026-05-01'}),
        batch({id: 'b2', expiryDate: '2026-04-01'}),
        batch({id: 'b3'}),
      ],
      noContext,
    );
    expect(stock.get('p1')?.nearestExpiry).toBe('2026-04-01');
  });

  it('nie podaje terminu, gdy żadna partia go nie ma', () => {
    const stock = stockByProduct([batch({id: 'b1'})], noContext);
    expect(stock.get('p1')?.nearestExpiry).toBeUndefined();
  });

  it('przelicza partie o innej jednostce bazowej, gdy są dane produktu', () => {
    const measurement: ProductMeasurement = {density: 1.03};
    const stock = stockByProduct(
      [
        batch({id: 'b1', canonical: {amount: 500, unit: 'g'}}),
        batch({id: 'b2', canonical: {amount: 1000, unit: 'ml'}}),
      ],
      () => ({measurement, baseUnit: 'g'}),
    );
    expect(stock.get('p1')?.canonical.amount).toBeCloseTo(1530, 6);
    expect(stock.get('p1')?.unconvertibleBatchIds).toEqual([]);
  });

  it('pomija partie bez danych do konwersji i zgłasza je', () => {
    const stock = stockByProduct(
      [
        batch({id: 'b1', canonical: {amount: 500, unit: 'g'}}),
        batch({id: 'b2', canonical: {amount: 1000, unit: 'ml'}}),
      ],
      () => ({baseUnit: 'g'}),
    );
    expect(stock.get('p1')?.canonical.amount).toBe(500);
    expect(stock.get('p1')?.unconvertibleBatchIds).toEqual(['b2']);
  });

  it('wybiera jednostkę dominującą, gdy produkt jej nie narzuca', () => {
    const stock = stockByProduct(
      [
        batch({id: 'b1', canonical: {amount: 1, unit: 'piece'}}),
        batch({id: 'b2', canonical: {amount: 2, unit: 'piece'}}),
      ],
      noContext,
    );
    expect(stock.get('p1')?.canonical.unit).toBe('piece');
  });

  it('zwraca partie w kolejności FEFO', () => {
    const stock = stockByProduct(
      [
        batch({id: 'b1', expiryDate: '2026-06-01'}),
        batch({id: 'b2', expiryDate: '2026-05-01'}),
      ],
      noContext,
    );
    expect(stock.get('p1')?.batches.map(item => item.id)).toEqual(['b2', 'b1']);
  });

  it('zwraca pustą mapę dla braku partii', () => {
    expect(stockByProduct([], noContext).size).toBe(0);
  });
});
