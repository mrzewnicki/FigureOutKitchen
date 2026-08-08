import {InventoryItem} from '../types';
import {
  buildConsumptionTransactions,
  hasShortfall,
  planConsumption,
} from './consume';

function batch(
  id: string,
  amount: number,
  expiryDate?: string,
  unit: 'g' | 'ml' | 'piece' = 'g',
): InventoryItem {
  return {
    id,
    productId: 'p1',
    quantity: {amount, unit},
    canonical: {amount, unit},
    expiryDate,
    addedAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
    schemaVersion: 1,
  };
}

function plan(quantityAmount: number, batches: InventoryItem[]) {
  const result = planConsumption({
    productId: 'p1',
    quantity: {amount: quantityAmount, unit: 'g'},
    batches,
  });
  if (!result.ok) {
    throw new Error(`Nieoczekiwany błąd konwersji: ${result.error}`);
  }
  return result.value;
}

describe('planConsumption', () => {
  it('zdejmuje z jednej partii, gdy wystarcza', () => {
    const result = plan(200, [batch('b1', 500)]);
    expect(result.entries).toEqual([
      {
        inventoryItemId: 'b1',
        takenCanonical: 200,
        remainingCanonical: 300,
        isDepleted: false,
      },
    ]);
    expect(result.shortfallCanonical).toBe(0);
  });

  it('zdejmuje z wielu partii w kolejności FEFO', () => {
    const result = plan(400, [
      batch('later', 300, '2026-06-01'),
      batch('sooner', 300, '2026-05-01'),
    ]);
    expect(result.entries.map(entry => entry.inventoryItemId)).toEqual([
      'sooner',
      'later',
    ]);
    expect(result.entries[0]?.takenCanonical).toBe(300);
    expect(result.entries[0]?.isDepleted).toBe(true);
    expect(result.entries[1]?.takenCanonical).toBe(100);
    expect(result.entries[1]?.remainingCanonical).toBe(200);
  });

  it('oznacza partię zużytą do zera', () => {
    const result = plan(500, [batch('b1', 500)]);
    expect(result.entries[0]?.isDepleted).toBe(true);
    expect(result.entries[0]?.remainingCanonical).toBe(0);
  });

  it('raportuje niedobór, gdy zapasu brakuje', () => {
    const result = plan(800, [batch('b1', 300), batch('b2', 200)]);
    expect(result.shortfallCanonical).toBe(300);
    expect(hasShortfall(result)).toBe(true);
    expect(result.entries).toHaveLength(2);
  });

  it('nie tworzy wpisów, gdy nie ma żadnej partii', () => {
    const result = plan(100, []);
    expect(result.entries).toEqual([]);
    expect(result.shortfallCanonical).toBe(100);
  });

  it('nie dotyka dalszych partii, gdy pierwsza pokrywa potrzebę', () => {
    const result = plan(100, [
      batch('b1', 500, '2026-05-01'),
      batch('b2', 500, '2026-06-01'),
    ]);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]?.inventoryItemId).toBe('b1');
  });

  it('pomija partie o niekonwertowalnej jednostce', () => {
    const result = plan(100, [batch('mililitry', 500, undefined, 'ml')]);
    expect(result.unconvertibleBatchIds).toEqual(['mililitry']);
    expect(result.shortfallCanonical).toBe(100);
  });

  it('przelicza partie w innej jednostce, gdy produkt ma gęstość', () => {
    const result = planConsumption({
      productId: 'p1',
      quantity: {amount: 100, unit: 'g'},
      batches: [batch('b1', 200, undefined, 'ml')],
      measurement: {density: 1},
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.entries[0]?.takenCanonical).toBe(100);
      expect(result.value.entries[0]?.remainingCanonical).toBe(100);
    }
  });

  it('zwraca błąd konwersji dla opakowania bez definicji', () => {
    const result = planConsumption({
      productId: 'p1',
      quantity: {amount: 1, unit: 'package'},
      batches: [batch('b1', 500)],
    });
    expect(result).toEqual({ok: false, error: 'missing_package_size'});
  });

  it('dopuszcza zużycie zerowe bez zmian w partiach', () => {
    const result = plan(0, [batch('b1', 500)]);
    expect(result.entries).toEqual([]);
    expect(result.shortfallCanonical).toBe(0);
  });
});

describe('buildConsumptionTransactions', () => {
  it('zapisuje saldo ujemne i wiąże wpis z partią', () => {
    const occurredAt = new Date('2026-03-10T18:00:00Z');
    const transactions = buildConsumptionTransactions(
      plan(400, [batch('b1', 300), batch('b2', 300)]),
      {type: 'CONSUME', occurredAt, reason: {kind: 'manual'}},
    );

    expect(transactions).toHaveLength(2);
    expect(transactions[0]).toEqual({
      productId: 'p1',
      inventoryItemId: 'b1',
      type: 'CONSUME',
      quantity: {amount: 300, unit: 'g'},
      canonical: {amount: -300, unit: 'g'},
      reason: {kind: 'manual'},
      occurredAt,
    });
    expect(transactions[1]?.canonical.amount).toBe(-100);
  });

  it('obsługuje wyrzucenie tym samym mechanizmem', () => {
    const transactions = buildConsumptionTransactions(
      plan(100, [batch('b1', 100)]),
      {
        type: 'DISCARD',
        occurredAt: new Date('2026-03-10T18:00:00Z'),
        reason: {kind: 'expiry'},
      },
    );
    expect(transactions[0]?.type).toBe('DISCARD');
    expect(transactions[0]?.canonical.amount).toBe(-100);
  });
});
