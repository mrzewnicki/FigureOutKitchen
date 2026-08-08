import {
  decodeInventoryItem,
  decodeInventoryTransaction,
  encodeInventoryItem,
  encodeInventoryTransaction,
} from './inventoryCodec';

const timestamp = (isoString: string) => ({
  toDate: () => new Date(isoString),
});

const validItem = {
  productId: 'p1',
  quantity: {amount: 2, unit: 'kg'},
  canonical: {amount: 2000, unit: 'g'},
  storage: 'pantry',
  expiryDate: '2026-06-30',
  addedAt: timestamp('2026-03-01T10:00:00Z'),
  updatedAt: timestamp('2026-03-01T10:00:00Z'),
  schemaVersion: 1,
};

describe('decodeInventoryItem', () => {
  it('dekoduje poprawną partię', () => {
    const result = decodeInventoryItem('b1', validItem);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.id).toBe('b1');
      expect(result.value.canonical).toEqual({amount: 2000, unit: 'g'});
      expect(result.value.addedAt).toEqual(new Date('2026-03-01T10:00:00Z'));
    }
  });

  it('odrzuca datę ważności w złym formacie', () => {
    expect(
      decodeInventoryItem('b1', {...validItem, expiryDate: '30.06.2026'}).ok,
    ).toBe(false);
  });

  it('odrzuca jednostkę kanoniczną spoza jednostek bazowych', () => {
    expect(
      decodeInventoryItem('b1', {
        ...validItem,
        canonical: {amount: 2, unit: 'kg'},
      }).ok,
    ).toBe(false);
  });

  it('odrzuca nieznane miejsce przechowywania', () => {
    expect(
      decodeInventoryItem('b1', {...validItem, storage: 'garaz'}).ok,
    ).toBe(false);
  });

  it('dopuszcza partię bez terminu i miejsca', () => {
    const {storage, expiryDate, ...rest} = validItem;
    void storage;
    void expiryDate;
    expect(decodeInventoryItem('b1', rest).ok).toBe(true);
  });
});

describe('decodeInventoryTransaction', () => {
  const validTransaction = {
    productId: 'p1',
    inventoryItemId: 'b1',
    type: 'CONSUME',
    quantity: {amount: 300, unit: 'g'},
    canonical: {amount: -300, unit: 'g'},
    reason: {kind: 'manual'},
    occurredAt: timestamp('2026-03-10T18:00:00Z'),
    createdAt: timestamp('2026-03-10T18:00:01Z'),
    schemaVersion: 1,
  };

  it('dekoduje wpis z saldem ujemnym', () => {
    const result = decodeInventoryTransaction('t1', validTransaction);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.canonical.amount).toBe(-300);
      expect(result.value.type).toBe('CONSUME');
    }
  });

  it('odrzuca nieznany typ operacji', () => {
    expect(
      decodeInventoryTransaction('t1', {...validTransaction, type: 'MOVE'}).ok,
    ).toBe(false);
  });

  it('odrzuca nieznany powód', () => {
    expect(
      decodeInventoryTransaction('t1', {
        ...validTransaction,
        reason: {kind: 'zachcianka'},
      }).ok,
    ).toBe(false);
  });
});

describe('encodeInventoryItem', () => {
  const now = new Date('2026-03-01T10:00:00Z');

  it('pomija pola bez wartości', () => {
    const encoded = encodeInventoryItem({
      productId: 'p1',
      quantity: {amount: 1, unit: 'piece'},
      canonical: {amount: 1, unit: 'piece'},
      addedAt: now,
      updatedAt: now,
    });

    expect('storage' in encoded).toBe(false);
    expect('expiryDate' in encoded).toBe(false);
    expect('note' in encoded).toBe(false);
    expect(encoded.schemaVersion).toBe(1);
  });

  it('przycina notatkę i pomija pustą', () => {
    const withNote = encodeInventoryItem({
      productId: 'p1',
      quantity: {amount: 1, unit: 'piece'},
      canonical: {amount: 1, unit: 'piece'},
      note: '  z promocji  ',
      addedAt: now,
      updatedAt: now,
    });
    expect(withNote.note).toBe('z promocji');

    const emptyNote = encodeInventoryItem({
      productId: 'p1',
      quantity: {amount: 1, unit: 'piece'},
      canonical: {amount: 1, unit: 'piece'},
      note: '   ',
      addedAt: now,
      updatedAt: now,
    });
    expect('note' in emptyNote).toBe(false);
  });
});

describe('encodeInventoryTransaction', () => {
  it('zapisuje moment utworzenia obok momentu zdarzenia', () => {
    const occurredAt = new Date('2026-03-10T18:00:00Z');
    const createdAt = new Date('2026-03-10T18:00:05Z');

    const encoded = encodeInventoryTransaction(
      {
        productId: 'p1',
        type: 'ADD',
        quantity: {amount: 2, unit: 'kg'},
        canonical: {amount: 2000, unit: 'g'},
        occurredAt,
      },
      createdAt,
    );

    expect(encoded.occurredAt).toEqual(occurredAt);
    expect(encoded.createdAt).toEqual(createdAt);
    expect('inventoryItemId' in encoded).toBe(false);
    expect('reason' in encoded).toBe(false);
  });
});
