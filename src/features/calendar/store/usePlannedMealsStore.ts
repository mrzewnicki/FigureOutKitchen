import {create} from 'zustand';

import {
  createPlannedMeal,
  deletePlannedMeal,
  observePlannedMeals,
  updatePlannedMeal,
} from '@/data/repositories/plannedMealRepository';
import {Id, IsoDate, PlannedMeal, PlannedMealDraft} from '@/domain/types';
import {DataStatus} from '@/features/products/store/useProductsStore';

interface PlannedMealsState {
  meals: PlannedMeal[];
  status: DataStatus;
  hasError: boolean;
  subscribe: () => () => void;
  create: (draft: PlannedMealDraft) => Promise<Id | undefined>;
  update: (id: Id, draft: PlannedMealDraft) => Promise<boolean>;
  remove: (id: Id) => Promise<boolean>;
  mealById: (id: Id) => PlannedMeal | undefined;
  mealsOnDate: (date: IsoDate) => PlannedMeal[];
}

export const usePlannedMealsStore = create<PlannedMealsState>((set, get) => ({
  meals: [],
  status: 'idle',
  hasError: false,

  subscribe: () => {
    set({status: 'loading', hasError: false});

    return observePlannedMeals({
      onChange: meals => {
        set({meals, status: 'ready', hasError: false});
      },
      onError: error => {
        console.error('Nie udało się odczytać planu posiłków:', error);
        set({status: 'error', hasError: true});
      },
    });
  },

  create: async draft => {
    try {
      return await createPlannedMeal(draft);
    } catch (error) {
      console.error('Nie udało się zapisać posiłku:', error);
      return undefined;
    }
  },

  update: async (id, draft) => {
    try {
      await updatePlannedMeal(id, draft);
      return true;
    } catch (error) {
      console.error('Nie udało się zaktualizować posiłku:', error);
      return false;
    }
  },

  remove: async id => {
    try {
      await deletePlannedMeal(id);
      return true;
    } catch (error) {
      console.error('Nie udało się usunąć posiłku:', error);
      return false;
    }
  },

  mealById: id => get().meals.find(meal => meal.id === id),

  mealsOnDate: date => get().meals.filter(meal => meal.date === date),
}));
