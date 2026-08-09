import {create} from 'zustand';

import {
  createRecipe as createRecipeInFirestore,
  deleteRecipe as deleteRecipeInFirestore,
  observeRecipes,
  setRecipeFlags,
  setRecipeNutritionCache,
  setRecipePhotos,
  updateRecipe as updateRecipeInFirestore,
} from '@/data/repositories/recipeRepository';
import {deleteRecipePhoto} from '@/data/storage/recipePhotoStorage';
import {Id, Recipe, RecipeDraft, RecipeNutritionCache} from '@/domain/types';
import {DataStatus} from '@/features/products/store/useProductsStore';

interface RecipesState {
  recipes: Recipe[];
  status: DataStatus;
  hasError: boolean;
  subscribe: () => () => void;
  create: (draft: RecipeDraft) => Promise<Id | undefined>;
  update: (id: Id, draft: RecipeDraft) => Promise<boolean>;
  remove: (id: Id) => Promise<boolean>;
  setFlags: (
    id: Id,
    flags: {isFavorite?: boolean; isAlwaysReady?: boolean},
  ) => Promise<boolean>;
  setPhotos: (id: Id, photos: readonly string[]) => Promise<boolean>;
  setNutritionCache: (id: Id, cache: RecipeNutritionCache) => Promise<void>;
  recipeById: (id: Id) => Recipe | undefined;
}

export const useRecipesStore = create<RecipesState>((set, get) => ({
  recipes: [],
  status: 'idle',
  hasError: false,

  subscribe: () => {
    set({status: 'loading', hasError: false});

    return observeRecipes({
      onChange: recipes => {
        set({recipes, status: 'ready', hasError: false});
      },
      onError: error => {
        console.error('Nie udało się odczytać przepisów:', error);
        set({status: 'error', hasError: true});
      },
    });
  },

  create: async draft => {
    try {
      return await createRecipeInFirestore(draft);
    } catch (error) {
      console.error('Nie udało się zapisać przepisu:', error);
      return undefined;
    }
  },

  update: async (id, draft) => {
    try {
      await updateRecipeInFirestore(id, draft);
      return true;
    } catch (error) {
      console.error('Nie udało się zaktualizować przepisu:', error);
      return false;
    }
  },

  remove: async id => {
    const photos = get().recipeById(id)?.photos ?? [];
    try {
      await deleteRecipeInFirestore(id);
    } catch (error) {
      console.error('Nie udało się usunąć przepisu:', error);
      return false;
    }

    // Pliki sprzątamy po dokumencie i nie blokujemy nimi wyniku — nieusunięte
    // zdjęcie jest tylko kosztem miejsca, a nieudane usunięcie przepisu
    // wymagałoby powtórzenia operacji przez użytkownika.
    await Promise.all(
      photos.map(async path => {
        try {
          await deleteRecipePhoto(path);
        } catch (error) {
          console.warn('Nie udało się usunąć zdjęcia przepisu:', error);
        }
      }),
    );
    return true;
  },

  setFlags: async (id, flags) => {
    try {
      await setRecipeFlags(id, flags);
      return true;
    } catch (error) {
      console.error('Nie udało się zmienić oznaczeń przepisu:', error);
      return false;
    }
  },

  setPhotos: async (id, photos) => {
    try {
      await setRecipePhotos(id, photos);
      return true;
    } catch (error) {
      console.error('Nie udało się zapisać zdjęć przepisu:', error);
      return false;
    }
  },

  /**
   * Zapis cache'u nie zwraca powodzenia — jest ubocznym efektem wyświetlenia
   * przepisu i nie ma sensu zawracać nim użytkownika.
   */
  setNutritionCache: async (id, cache) => {
    try {
      await setRecipeNutritionCache(id, cache);
    } catch (error) {
      console.warn('Nie udało się zapisać cache kalkulacji:', error);
    }
  },

  recipeById: id => get().recipes.find(recipe => recipe.id === id),
}));
