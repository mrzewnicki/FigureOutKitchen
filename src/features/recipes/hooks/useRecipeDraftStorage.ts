import {useCallback, useEffect, useRef, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {emptyRecipeForm, RecipeFormState} from '../model/formState';

const DRAFT_KEY = 'recipes.newDraft';

/**
 * Szkic nowego przepisu przeżywa wyjście z ekranu — kreator ma cztery kroki,
 * a w połowie trzeba czasem dodać brakujący produkt do katalogu
 * (docs/06-features/03-recipes.md). Przepisu w edycji nie buforujemy: źródłem
 * prawdy jest wtedy dokument w Firestore.
 */
export function useRecipeDraftStorage(enabled: boolean): {
  initialState: RecipeFormState | undefined;
  isLoaded: boolean;
  wasRestored: boolean;
  persist: (state: RecipeFormState) => void;
  clear: () => Promise<void>;
} {
  const [initialState, setInitialState] = useState<RecipeFormState>();
  const [isLoaded, setIsLoaded] = useState(!enabled);
  const [wasRestored, setWasRestored] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;

    void AsyncStorage.getItem(DRAFT_KEY)
      .then(raw => {
        if (cancelled) {
          return;
        }
        if (raw !== null) {
          const parsed = parseDraft(raw);
          if (parsed) {
            setInitialState(parsed);
            setWasRestored(true);
          }
        }
        setIsLoaded(true);
      })
      .catch(error => {
        console.warn('Nie udało się odczytać szkicu przepisu:', error);
        if (!cancelled) {
          setIsLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  // Zapis jest opóźniony, żeby nie dotykać dysku przy każdym znaku.
  const persist = useCallback(
    (state: RecipeFormState) => {
      if (!enabled) {
        return;
      }
      if (timeout.current !== null) {
        clearTimeout(timeout.current);
      }
      timeout.current = setTimeout(() => {
        timeout.current = null;
        void AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(state)).catch(
          error => console.warn('Nie udało się zapisać szkicu przepisu:', error),
        );
      }, 600);
    },
    [enabled],
  );

  const clear = useCallback(async () => {
    if (timeout.current !== null) {
      clearTimeout(timeout.current);
      timeout.current = null;
    }
    try {
      await AsyncStorage.removeItem(DRAFT_KEY);
    } catch (error) {
      console.warn('Nie udało się usunąć szkicu przepisu:', error);
    }
  }, []);

  useEffect(
    () => () => {
      if (timeout.current !== null) {
        clearTimeout(timeout.current);
      }
    },
    [],
  );

  return {initialState, isLoaded, wasRestored, persist, clear};
}

/**
 * Szkic mógł powstać w starszej wersji aplikacji. Zamiast ufać zapisowi,
 * dokładamy brakujące pola z pustego formularza i odrzucamy zapis, który nie
 * jest obiektem.
 */
function parseDraft(raw: string): RecipeFormState | undefined {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return undefined;
    }
    return {...emptyRecipeForm(), ...(parsed as Partial<RecipeFormState>)};
  } catch {
    return undefined;
  }
}
