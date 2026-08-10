import {create} from 'zustand';

import {
  createProduct as createProductInRepo,
  deleteProduct as deleteProductInRepo,
  findProductByBarcode as findProductByBarcodeInRepo,
  observeProducts,
  setProductArchived,
  updateProduct as updateProductInRepo,
} from '@/data/repositories/productRepository';
import {canDeleteProduct} from '@/domain/products/canDeleteProduct';
import {findProductByBarcode} from '@/domain/products/findByBarcode';
import {Id, Product, ProductDraft} from '@/domain/types';
import {usePlannedMealsStore} from '@/features/calendar/store/usePlannedMealsStore';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {useShoppingStore} from '@/features/shopping/store/useShoppingStore';

export type DataStatus = 'idle' | 'loading' | 'ready' | 'error';

export type DeleteProductResult = 'deleted' | 'blocked' | 'error';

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
  /**
   * Idempotentne utworzenie po kodzie kreskowym: lokalny katalog → Firestore → create.
   */
  getOrCreateByBarcode: (
    barcode: string,
    draft: ProductDraft,
  ) => Promise<Id | undefined>;
  update: (id: Id, draft: ProductDraft) => Promise<boolean>;
  setArchived: (id: Id, isArchived: boolean) => Promise<boolean>;
  remove: (id: Id) => Promise<DeleteProductResult>;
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
      const id = await createProductInRepo(draft);
      set({lastCreatedId: id});
      return id;
    } catch (error) {
      console.error('Nie udało się zapisać produktu:', error);
      return undefined;
    }
  },

  getOrCreateByBarcode: async (barcode, draft) => {
    const code = barcode.trim();
    if (code.length === 0) {
      return undefined;
    }

    const local = findProductByBarcode(get().products, code);
    if (local) {
      return local.id;
    }

    try {
      const remote = await findProductByBarcodeInRepo(code);
      if (remote) {
        return remote.id;
      }
    } catch (error) {
      console.error('Nie udało się sprawdzić kodu kreskowego:', error);
    }

    const merged: ProductDraft = {
      ...draft,
      barcodes: Array.from(new Set([...(draft.barcodes ?? []), code])),
    };
    return get().create(merged);
  },

  update: async (id, draft) => {
    try {
      await updateProductInRepo(id, draft);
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

  remove: async id => {
    const usage = {
      productId: id,
      inventoryItems: useInventoryStore.getState().items,
      recipes: useRecipesStore.getState().recipes,
      shoppingLists: useShoppingStore.getState().lists,
      plannedMeals: usePlannedMealsStore.getState().meals,
    };

    if (!canDeleteProduct(usage)) {
      return 'blocked';
    }

    try {
      await deleteProductInRepo(id);
      return 'deleted';
    } catch (error) {
      console.error('Nie udało się usunąć produktu:', error);
      return 'error';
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
