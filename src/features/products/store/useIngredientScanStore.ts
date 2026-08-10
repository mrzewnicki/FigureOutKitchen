import {create} from 'zustand';

import {ComparableProductFields} from '@/domain/products/productFieldDiff';

export interface IngredientScanPhoto {
  base64: string;
  mimeType: string;
}

interface IngredientScanStore {
  photo?: IngredientScanPhoto;
  /** Migawka bieżącego stanu formularza przed OCR. */
  currentFields?: ComparableProductFields;
  /** Wynik po zatwierdzeniu przez użytkownika na ekranie przeglądu. */
  pendingPatch?: Partial<ComparableProductFields>;
  /** Wejście z formularza — jeszcze bez zdjęcia (ekran z AppBar / anuluj). */
  prepareScan: (currentFields: ComparableProductFields) => void;
  setPhoto: (photo: IngredientScanPhoto) => void;
  clearPhoto: () => void;
  setPendingPatch: (patch: Partial<ComparableProductFields>) => void;
  consumePendingPatch: () => Partial<ComparableProductFields> | undefined;
  clear: () => void;
}

export const useIngredientScanStore = create<IngredientScanStore>((set, get) => ({
  photo: undefined,
  currentFields: undefined,
  pendingPatch: undefined,

  prepareScan: currentFields =>
    set({
      photo: undefined,
      currentFields,
      pendingPatch: undefined,
    }),

  setPhoto: photo => set({photo, pendingPatch: undefined}),

  clearPhoto: () => set({photo: undefined}),

  setPendingPatch: patch => set({pendingPatch: patch}),

  consumePendingPatch: () => {
    const patch = get().pendingPatch;
    if (patch) {
      set({
        pendingPatch: undefined,
        photo: undefined,
        currentFields: undefined,
      });
    }
    return patch;
  },

  clear: () =>
    set({
      photo: undefined,
      currentFields: undefined,
      pendingPatch: undefined,
    }),
}));
