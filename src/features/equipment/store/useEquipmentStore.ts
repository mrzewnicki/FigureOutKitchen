import {create} from 'zustand';

import {
  createEquipment as createEquipmentInFirestore,
  createEquipmentBatch,
  deleteEquipment as deleteEquipmentInFirestore,
  observeEquipment,
  setEquipmentAvailable,
  updateEquipment as updateEquipmentInFirestore,
} from '@/data/repositories/equipmentRepository';
import {Equipment, EquipmentDraft, Id} from '@/domain/types';
import {DataStatus} from '@/features/products/store/useProductsStore';

interface EquipmentState {
  equipment: Equipment[];
  status: DataStatus;
  hasError: boolean;
  subscribe: () => () => void;
  create: (draft: EquipmentDraft) => Promise<Id | undefined>;
  createMany: (drafts: readonly EquipmentDraft[]) => Promise<boolean>;
  update: (id: Id, draft: EquipmentDraft) => Promise<boolean>;
  setAvailable: (id: Id, isAvailable: boolean) => Promise<boolean>;
  remove: (id: Id) => Promise<boolean>;
  equipmentById: (id: Id) => Equipment | undefined;
}

export const useEquipmentStore = create<EquipmentState>((set, get) => ({
  equipment: [],
  status: 'idle',
  hasError: false,

  subscribe: () => {
    set({status: 'loading', hasError: false});

    return observeEquipment({
      onChange: equipment => {
        set({equipment, status: 'ready', hasError: false});
      },
      onError: error => {
        console.error('Nie udało się odczytać sprzętu:', error);
        set({status: 'error', hasError: true});
      },
    });
  },

  create: async draft => {
    try {
      return await createEquipmentInFirestore(draft);
    } catch (error) {
      console.error('Nie udało się zapisać sprzętu:', error);
      return undefined;
    }
  },

  createMany: async drafts => {
    try {
      await createEquipmentBatch(drafts);
      return true;
    } catch (error) {
      console.error('Nie udało się zapisać zestawu sprzętu:', error);
      return false;
    }
  },

  update: async (id, draft) => {
    try {
      await updateEquipmentInFirestore(id, draft);
      return true;
    } catch (error) {
      console.error('Nie udało się zaktualizować sprzętu:', error);
      return false;
    }
  },

  setAvailable: async (id, isAvailable) => {
    try {
      await setEquipmentAvailable(id, isAvailable);
      return true;
    } catch (error) {
      console.error('Nie udało się zmienić dostępności sprzętu:', error);
      return false;
    }
  },

  remove: async id => {
    try {
      await deleteEquipmentInFirestore(id);
      return true;
    } catch (error) {
      console.error('Nie udało się usunąć sprzętu:', error);
      return false;
    }
  },

  equipmentById: id => get().equipment.find(item => item.id === id),
}));
