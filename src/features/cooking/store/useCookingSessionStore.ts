import AsyncStorage from '@react-native-async-storage/async-storage';
import {create} from 'zustand';

import {Id} from '@/domain/types';

const STORAGE_KEY = 'cooking.session.v1';

export interface CookingSession {
  recipeId: Id;
  servings: number;
  currentStepIndex: number;
  startedAt: string;
  plannedMealId?: Id;
  /** Epoch ms — aktywny minutnik kroku. */
  timerEndsAt?: number;
  timerStepIndex?: number;
}

interface CookingSessionState {
  session: CookingSession | undefined;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  start: (input: {
    recipeId: Id;
    servings: number;
    plannedMealId?: Id;
  }) => Promise<void>;
  setStepIndex: (index: number) => Promise<void>;
  setTimer: (endsAt: number | undefined, stepIndex?: number) => Promise<void>;
  clear: () => Promise<void>;
}

async function persist(session: CookingSession | undefined): Promise<void> {
  if (!session) {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return;
  }
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export const useCookingSessionStore = create<CookingSessionState>((set, get) => ({
  session: undefined,
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) {
        set({session: undefined, hydrated: true});
        return;
      }
      const parsed = JSON.parse(raw) as CookingSession;
      if (
        typeof parsed.recipeId !== 'string' ||
        typeof parsed.servings !== 'number' ||
        typeof parsed.currentStepIndex !== 'number'
      ) {
        await AsyncStorage.removeItem(STORAGE_KEY);
        set({session: undefined, hydrated: true});
        return;
      }
      set({session: parsed, hydrated: true});
    } catch {
      set({session: undefined, hydrated: true});
    }
  },

  start: async input => {
    const session: CookingSession = {
      recipeId: input.recipeId,
      servings: input.servings,
      currentStepIndex: 0,
      startedAt: new Date().toISOString(),
      plannedMealId: input.plannedMealId,
    };
    await persist(session);
    set({session});
  },

  setStepIndex: async index => {
    const current = get().session;
    if (!current) {
      return;
    }
    const session = {...current, currentStepIndex: Math.max(0, index)};
    await persist(session);
    set({session});
  },

  setTimer: async (endsAt, stepIndex) => {
    const current = get().session;
    if (!current) {
      return;
    }
    const session: CookingSession = {
      ...current,
      timerEndsAt: endsAt,
      timerStepIndex: endsAt === undefined ? undefined : stepIndex,
    };
    await persist(session);
    set({session});
  },

  clear: async () => {
    await persist(undefined);
    set({session: undefined});
  },
}));
