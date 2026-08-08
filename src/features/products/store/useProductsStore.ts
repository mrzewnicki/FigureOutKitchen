import {create} from 'zustand';

import {
  createProduct as createProductInFirestore,
  observeProducts,
  setProductArchived,
  updateProduct as updateProductInFirestore,
} from '@/data/repositories/productRepository';
import {Id, Product, ProductDraft} from '@/domain/types';

export type DataStatus = 'idle' | 'loading' | 'ready' | 'error';

interface ProductsState {
  products: Product[];
  status: DataStatus;
  hasError: boolean;
  /**
   * Identyfikator produktu utworzonego jako ostatni. Pozwala ekranowi dodawania
   * partii podnieść świeżo utworzony produkt po powrocie z formularza, bez
   * przekazywania funkcji przez parametry nawigacji (te muszą być serializowalne).
   */
  lastCreatedId?: Id;
  subscribe: () => () => void;
  create: (draft: ProductDraft) => Promise<Id | undefined>;
  update: (id: Id, draft: ProductDraft) => Promise<boolean>;
  setArchived: (id: Id, isArchived: boolean) => Promise<boolean>;
  consumeLastCreatedId: () => Id | undefined;
}

export const useProductsStore = create<ProductsState>((set, get) => ({
  products: [],
  status: 'idle',
  hasError: false,

  subscribe: () => {
    set({status: 'loading', hasError: false});

    return observeProducts({
      onChange: products => {
        set({products, status: 'ready', hasError: false});
      },
      onError: error => {
        console.error('Nie udało się odczytać produktów:', error);
        set({status: 'error', hasError: true});
      },
    });
  },

  create: async draft => {
    try {
      const id = await createProductInFirestore(draft);
      set({lastCreatedId: id});
      return id;
    } catch (error) {
      console.error('Nie udało się zapisać produktu:', error);
      return undefined;
    }
  },

  update: async (id, draft) => {
    try {
      await updateProductInFirestore(id, draft);
      return true;
    } catch (error) {
      console.error('Nie udało się zaktualizować produktu:', error);
      return false;
    }
  },

  setArchived: async (id, isArchived) => {
    try {
      await setProductArchived(id, isArchived);
      return true;
    } catch (error) {
      console.error('Nie udało się zmienić archiwizacji produktu:', error);
      return false;
    }
  },

  consumeLastCreatedId: () => {
    const id = get().lastCreatedId;
    if (id) {
      set({lastCreatedId: undefined});
    }
    return id;
  },
}));
