import {create} from 'zustand';

import {Id, Product, ProductDraft} from '@/domain/types';
import {FoodLookupSource} from '@/services/food/types';

export interface BarcodeLookupState {
  barcode: string;
  source: FoodLookupSource;
  product?: Product;
  draft?: ProductDraft;
  externalId?: string;
}

interface BarcodeScanStore {
  lastLookup?: BarcodeLookupState;
  /** Po utworzeniu produktu z skanu — id do szybkiego dodania ilości. */
  pendingPantryProductId?: Id;
  setLookup: (lookup: BarcodeLookupState) => void;
  clearLookup: () => void;
  setPendingPantryProductId: (id: Id | undefined) => void;
  consumePendingPantryProductId: () => Id | undefined;
}

export const useBarcodeScanStore = create<BarcodeScanStore>((set, get) => ({
  lastLookup: undefined,
  pendingPantryProductId: undefined,

  setLookup: lookup => set({lastLookup: lookup}),
  clearLookup: () => set({lastLookup: undefined}),
  setPendingPantryProductId: id => set({pendingPantryProductId: id}),
  consumePendingPantryProductId: () => {
    const id = get().pendingPantryProductId;
    if (id) {
      set({pendingPantryProductId: undefined});
    }
    return id;
  },
}));
