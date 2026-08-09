import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {
  deleteRecipePhoto,
  recipePhotoUrl,
  uploadRecipePhoto,
} from '@/data/storage/recipePhotoStorage';
import {Id} from '@/domain/types';
import {createLocalId} from '@/features/shared/id';
import {PhotoSource, pickPhoto} from '@/features/shared/media/pickPhoto';

import {useRecipesStore} from '../store/useRecipesStore';

/**
 * Miniatury pokazujemy z adresu pobrania, a adresy trzymamy w pamięci procesu.
 * Każde `getDownloadURL` to zapytanie do Storage, więc bez cache’u powrót na
 * ekran przepisu kosztowałby transfer przy każdym renderze listy.
 */
const urlCache = new Map<string, string>();

/** Reguły Storage odrzucają pliki od 5 MB (firebase/storage.rules). */
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type PhotoError = 'pick' | 'denied' | 'tooLarge' | 'upload' | 'delete';

export interface RecipePhoto {
  path: string;
  url?: string;
}

export interface RecipePhotosState {
  photos: RecipePhoto[];
  busy: boolean;
  error?: PhotoError;
  clearError: () => void;
  add: (source: PhotoSource) => Promise<void>;
  remove: (path: string) => Promise<void>;
}

export function useRecipePhotos(input: {
  recipeId: Id;
  paths: readonly string[];
}): RecipePhotosState {
  const {recipeId, paths} = input;
  const setPhotos = useRecipesStore(state => state.setPhotos);

  const [urls, setUrls] = useState<Record<string, string>>(() =>
    resolveFromCache(paths),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PhotoError | undefined>(undefined);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const pathsKey = paths.join('|');

  useEffect(() => {
    const missing = pathsKey.length > 0 ? pathsKey.split('|') : [];
    const pending = missing.filter(path => !urlCache.has(path));
    if (pending.length === 0) {
      setUrls(resolveFromCache(missing));
      return;
    }

    let cancelled = false;
    void Promise.all(
      pending.map(async path => {
        try {
          urlCache.set(path, await recipePhotoUrl(path));
        } catch (cause) {
          console.error('Nie udało się pobrać adresu zdjęcia:', cause);
        }
      }),
    ).then(() => {
      if (!cancelled && mounted.current) {
        setUrls(resolveFromCache(missing));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [pathsKey]);

  const photos = useMemo(
    () => paths.map(path => ({path, url: urls[path]})),
    [paths, urls],
  );

  const add = useCallback(
    async (source: PhotoSource) => {
      const picked = await pickPhoto(source);
      if (picked.status === 'cancelled') {
        return;
      }
      if (picked.status === 'denied') {
        setError('denied');
        return;
      }
      if (picked.status === 'error') {
        setError('pick');
        return;
      }
      if (
        picked.photo.fileSize !== undefined &&
        picked.photo.fileSize >= MAX_UPLOAD_BYTES
      ) {
        setError('tooLarge');
        return;
      }

      setBusy(true);
      setError(undefined);
      try {
        const path = await uploadRecipePhoto({
          recipeId,
          photoId: createLocalId('photo'),
          localUri: picked.photo.uri,
        });
        const saved = await setPhotos(recipeId, [...paths, path]);
        if (!saved) {
          await safeDelete(path);
          setError('upload');
          return;
        }
        urlCache.set(path, await recipePhotoUrl(path));
        if (mounted.current) {
          setUrls(resolveFromCache([...paths, path]));
        }
      } catch (cause) {
        console.error('Nie udało się wysłać zdjęcia:', cause);
        setError('upload');
      } finally {
        if (mounted.current) {
          setBusy(false);
        }
      }
    },
    [paths, recipeId, setPhotos],
  );

  const remove = useCallback(
    async (path: string) => {
      setBusy(true);
      setError(undefined);
      try {
        const saved = await setPhotos(
          recipeId,
          paths.filter(item => item !== path),
        );
        if (!saved) {
          setError('delete');
          return;
        }
        // Plik usuwamy po dokumencie: gdyby zapis nie przeszedł, przepis
        // wskazywałby na nieistniejące zdjęcie.
        await deleteRecipePhoto(path);
        urlCache.delete(path);
      } catch (cause) {
        console.error('Nie udało się usunąć zdjęcia:', cause);
        setError('delete');
      } finally {
        if (mounted.current) {
          setBusy(false);
        }
      }
    },
    [paths, recipeId, setPhotos],
  );

  const clearError = useCallback(() => setError(undefined), []);

  return {photos, busy, error, clearError, add, remove};
}

function resolveFromCache(paths: readonly string[]): Record<string, string> {
  const result: Record<string, string> = {};
  paths.forEach(path => {
    const url = urlCache.get(path);
    if (url) {
      result[path] = url;
    }
  });
  return result;
}

async function safeDelete(path: string): Promise<void> {
  try {
    await deleteRecipePhoto(path);
  } catch (cause) {
    console.error('Nie udało się wycofać wysłanego zdjęcia:', cause);
  }
}
