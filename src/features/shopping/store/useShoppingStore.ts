import {create} from 'zustand';

import {
  createShoppingList,
  deleteShoppingList,
  finishShopping,
  observeShoppingLists,
  PurchasedEntry,
  setShoppingListItems,
  updateShoppingList,
} from '@/data/repositories/shoppingRepository';
import {
  Id,
  ShoppingList,
  ShoppingListDraft,
  ShoppingListItem,
} from '@/domain/types';
import {DataStatus} from '@/features/products/store/useProductsStore';

interface ShoppingState {
  lists: ShoppingList[];
  status: DataStatus;
  hasError: boolean;
  subscribe: () => () => void;
  create: (draft: ShoppingListDraft) => Promise<Id | undefined>;
  update: (id: Id, draft: ShoppingListDraft) => Promise<boolean>;
  setItems: (id: Id, items: readonly ShoppingListItem[]) => Promise<boolean>;
  remove: (id: Id) => Promise<boolean>;
  finish: (input: {
    listId: Id;
    purchased: readonly PurchasedEntry[];
    remainingItems: readonly ShoppingListItem[];
  }) => Promise<boolean>;
  listById: (id: Id) => ShoppingList | undefined;
  activeList: () => ShoppingList | undefined;
}

export const useShoppingStore = create<ShoppingState>((set, get) => ({
  lists: [],
  status: 'idle',
  hasError: false,

  subscribe: () => {
    set({status: 'loading', hasError: false});

    return observeShoppingLists({
      onChange: lists => {
        set({lists, status: 'ready', hasError: false});
      },
      onError: error => {
        console.error('Nie udało się odczytać list zakupów:', error);
        set({status: 'error', hasError: true});
      },
    });
  },

  create: async draft => {
    try {
      return await createShoppingList(draft);
    } catch (error) {
      console.error('Nie udało się utworzyć listy zakupów:', error);
      return undefined;
    }
  },

  update: async (id, draft) => {
    try {
      await updateShoppingList(id, draft);
      return true;
    } catch (error) {
      console.error('Nie udało się zaktualizować listy zakupów:', error);
      return false;
    }
  },

  setItems: async (id, items) => {
    try {
      await setShoppingListItems(id, items);
      return true;
    } catch (error) {
      console.error('Nie udało się zapisać pozycji listy:', error);
      return false;
    }
  },

  remove: async id => {
    try {
      await deleteShoppingList(id);
      return true;
    } catch (error) {
      console.error('Nie udało się usunąć listy zakupów:', error);
      return false;
    }
  },

  finish: async input => {
    try {
      await finishShopping(input);
      return true;
    } catch (error) {
      console.error('Nie udało się zakończyć zakupów:', error);
      return false;
    }
  },

  listById: id => get().lists.find(list => list.id === id),

  /** Tylko jedna lista może być w trybie zakupów (docs/06-features/06-shopping.md). */
  activeList: () => get().lists.find(list => list.status === 'shopping'),
}));
