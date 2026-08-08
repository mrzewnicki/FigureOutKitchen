import {create} from 'zustand';

import {
  addInventoryItem,
  AddInventoryItemInput,
  applyConsumption,
  deleteInventoryItem,
  observeInventoryItems,
  updateInventoryItem,
  UpdateInventoryItemInput,
} from '@/data/repositories/inventoryRepository';
import {
  ConsumptionPlan,
  planConsumption,
} from '@/domain/inventory/consume';
import {
  Id,
  InventoryItem,
  ProductMeasurement,
  Quantity,
  TransactionReason,
  TransactionType,
} from '@/domain/types';
import {ConversionErrorCode} from '@/domain/units/convert';

import {DataStatus} from '@/features/products/store/useProductsStore';

export type ConsumeOutcome =
  | {kind: 'done'; plan: ConsumptionPlan}
  | {kind: 'shortfall'; plan: ConsumptionPlan}
  | {kind: 'conversionError'; error: ConversionErrorCode}
  | {kind: 'saveError'};

interface InventoryState {
  items: InventoryItem[];
  status: DataStatus;
  hasError: boolean;
  subscribe: () => () => void;
  addItem: (input: AddInventoryItemInput) => Promise<boolean>;
  consume: (input: {
    productId: Id;
    quantity: Quantity;
    measurement?: ProductMeasurement;
    type: Extract<TransactionType, 'CONSUME' | 'DISCARD'>;
    reason?: TransactionReason;
  }) => Promise<ConsumeOutcome>;
  updateItem: (input: UpdateInventoryItemInput) => Promise<boolean>;
  removeItem: (item: InventoryItem) => Promise<boolean>;
  batchesOf: (productId: Id) => InventoryItem[];
  itemById: (id: Id) => InventoryItem | undefined;
}

export const useInventoryStore = create<InventoryState>((set, get) => ({
  items: [],
  status: 'idle',
  hasError: false,

  subscribe: () => {
    set({status: 'loading', hasError: false});

    return observeInventoryItems({
      onChange: items => {
        set({items, status: 'ready', hasError: false});
      },
      onError: error => {
        console.error('Nie udało się odczytać spiżarni:', error);
        set({status: 'error', hasError: true});
      },
    });
  },

  addItem: async input => {
    try {
      await addInventoryItem(input);
      return true;
    } catch (error) {
      console.error('Nie udało się dodać pozycji do spiżarni:', error);
      return false;
    }
  },

  /**
   * Zużycie liczy domena (FEFO), zapis wykonuje repozytorium w jednym wsadzie.
   * Niedobór nie blokuje zapisu — zdejmujemy tyle, ile jest, i zgłaszamy braki,
   * bo spiżarnia nie może zejść poniżej zera (docs/04 §5).
   */
  consume: async input => {
    const batches = get().batchesOf(input.productId);

    const plan = planConsumption({
      productId: input.productId,
      quantity: input.quantity,
      batches,
      measurement: input.measurement,
    });

    if (!plan.ok) {
      return {kind: 'conversionError', error: plan.error};
    }

    try {
      await applyConsumption({
        plan: plan.value,
        batches,
        measurement: input.measurement,
        type: input.type,
        reason: input.reason,
      });
    } catch (error) {
      console.error('Nie udało się zapisać zużycia:', error);
      return {kind: 'saveError'};
    }

    return plan.value.shortfallCanonical > 0
      ? {kind: 'shortfall', plan: plan.value}
      : {kind: 'done', plan: plan.value};
  },

  updateItem: async input => {
    try {
      await updateInventoryItem(input);
      return true;
    } catch (error) {
      console.error('Nie udało się zapisać zmian w partii:', error);
      return false;
    }
  },

  removeItem: async item => {
    try {
      await deleteInventoryItem(item);
      return true;
    } catch (error) {
      console.error('Nie udało się usunąć partii:', error);
      return false;
    }
  },

  batchesOf: productId =>
    get().items.filter(item => item.productId === productId),

  itemById: id => get().items.find(item => item.id === id),
}));
