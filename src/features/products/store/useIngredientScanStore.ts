import {create} from 'zustand';

import {ComparableProductFields} from '@/domain/products/productFieldDiff';

/** Maks. zdjęć etykiety w jednym wywołaniu OCR (koszt / timeout). */
export const MAX_INGREDIENT_OCR_PHOTOS = 5;

export interface IngredientScanPhoto {
  base64: string;
  mimeType: string;
  /** Podgląd na ekranie stagingu (nie wysyłany do API). */
  uri?: string;
}

interface IngredientScanStore {
  photos: IngredientScanPhoto[];
  /** Migawka bieżącego stanu formularza przed OCR. */
  currentFields?: ComparableProductFields;
  /** Wynik po zatwierdzeniu przez użytkownika na ekranie przeglądu. */
  pendingPatch?: Partial<ComparableProductFields>;
  /** Wejście z formularza — jeszcze bez zdjęć (ekran z AppBar / anuluj). */
  prepareScan: (currentFields: ComparableProductFields) => void;
  addPhotos: (photos: IngredientScanPhoto[]) => void;
  removePhotoAt: (index: number) => void;
  clearPhotos: () => void;
  setPendingPatch: (patch: Partial<ComparableProductFields>) => void;
  consumePendingPatch: () => Partial<ComparableProductFields> | undefined;
  clear: () => void;
}

export const useIngredientScanStore = create<IngredientScanStore>((set, get) => ({
  photos: [],
  currentFields: undefined,
  pendingPatch: undefined,

  prepareScan: currentFields =>
    set({
      photos: [],
      currentFields,
      pendingPatch: undefined,
    }),

  addPhotos: incoming => {
    const current = get().photos;
    const room = MAX_INGREDIENT_OCR_PHOTOS - current.length;
    if (room <= 0) {
      return;
    }
    set({
      photos: [...current, ...incoming.slice(0, room)],
      pendingPatch: undefined,
    });
  },

  removePhotoAt: index =>
    set(state => ({
      photos: state.photos.filter((_, i) => i !== index),
    })),

  clearPhotos: () => set({photos: []}),

  setPendingPatch: patch => set({pendingPatch: patch}),

  consumePendingPatch: () => {
    const patch = get().pendingPatch;
    if (patch) {
      set({
        pendingPatch: undefined,
        photos: [],
        currentFields: undefined,
      });
    }
    return patch;
  },

  clear: () =>
    set({
      photos: [],
      currentFields: undefined,
      pendingPatch: undefined,
    }),
}));
