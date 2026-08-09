import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from '@react-native-firebase/firestore';

import {Id, Recipe, RecipeDraft, RecipeNutritionCache} from '@/domain/types';

import {decodeRecipe, encodeRecipeDraft} from '../codecs/recipeCodec';
import {compact} from '../codecs/values';
import {getDb, requireUid} from '../firestore/client';
import {collectionPath, documentPath} from '../firestore/paths';
import {ObserveHandlers, Unsubscribe} from './productRepository';

function recipesCollection() {
  return collection(getDb(), collectionPath(requireUid(), 'recipes'));
}

function recipeDocument(id: Id) {
  return doc(getDb(), documentPath(requireUid(), 'recipes', id));
}

export function observeRecipes(
  handlers: ObserveHandlers<Recipe[]>,
): Unsubscribe {
  const recipesQuery = query(
    recipesCollection(),
    orderBy('nameNormalized', 'asc'),
  );

  return onSnapshot(
    recipesQuery,
    snapshot => {
      const recipes: Recipe[] = [];
      const problems: string[] = [];

      for (const document of snapshot.docs) {
        const decoded = decodeRecipe(document.id, document.data());
        if (decoded.ok) {
          recipes.push(decoded.value);
        } else {
          problems.push(decoded.error);
        }
      }

      if (problems.length > 0) {
        console.warn('Pominięto uszkodzone przepisy:', problems);
      }

      handlers.onChange(recipes);
    },
    handlers.onError,
  );
}

export async function createRecipe(draft: RecipeDraft): Promise<Id> {
  const now = new Date();
  const reference = await addDoc(
    recipesCollection(),
    encodeRecipeDraft(draft, {createdAt: now, updatedAt: now}),
  );
  return reference.id;
}

export async function updateRecipe(
  id: Id,
  draft: RecipeDraft,
): Promise<void> {
  await updateDoc(
    recipeDocument(id),
    encodeRecipeDraft(draft, {updatedAt: new Date()}),
  );
}

/**
 * Przepisy usuwamy na wprost — w odróżnieniu od produktów nie są powiązane
 * z historią spiżarni, więc nie ma czego archiwizować.
 */
export async function deleteRecipe(id: Id): Promise<void> {
  await deleteDoc(recipeDocument(id));
}

export async function setRecipeFlags(
  id: Id,
  flags: {isFavorite?: boolean; isAlwaysReady?: boolean},
): Promise<void> {
  await updateDoc(recipeDocument(id), {...flags, updatedAt: new Date()});
}

/**
 * Cache kalkulacji zapisujemy osobno od reszty przepisu, bo powstaje przy
 * wyświetleniu, a nie przy edycji — `updatedAt` przepisu zostaje nietknięty,
 * żeby zapis wyniku nie unieważniał cache'u przez własną zmianę dokumentu.
 */
export async function setRecipeNutritionCache(
  id: Id,
  cache: RecipeNutritionCache,
): Promise<void> {
  await updateDoc(recipeDocument(id), {
    nutritionCache: compact(cache),
  });
}

export async function setRecipePhotos(
  id: Id,
  photos: readonly string[],
): Promise<void> {
  await updateDoc(recipeDocument(id), {
    photos: [...photos],
    updatedAt: new Date(),
  });
}
