import {getApp} from '@react-native-firebase/app';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  putFile,
  ref,
} from '@react-native-firebase/storage';

import {Id} from '@/domain/types';

import {requireUid} from '../firestore/client';

/**
 * Zdjęcia przepisów w Firebase Storage pod `users/{uid}/recipes/{recipeId}/…`
 * (docs/06-features/03-recipes.md). W dokumencie przepisu trzymamy **ścieżki**,
 * nie adresy URL — adresy z tokenem wygasają i nie dałoby się ich odtworzyć po
 * przeinstalowaniu aplikacji.
 */

function storageRef(path: string) {
  return ref(getStorage(getApp()), path);
}

export function recipePhotoPath(recipeId: Id, photoId: string): string {
  return `users/${requireUid()}/recipes/${recipeId}/${photoId}.jpg`;
}

export async function uploadRecipePhoto(input: {
  recipeId: Id;
  photoId: string;
  localUri: string;
}): Promise<string> {
  const path = recipePhotoPath(input.recipeId, input.photoId);
  await putFile(storageRef(path), input.localUri, {contentType: 'image/jpeg'});
  return path;
}

export async function recipePhotoUrl(path: string): Promise<string> {
  return getDownloadURL(storageRef(path));
}

export async function deleteRecipePhoto(path: string): Promise<void> {
  await deleteObject(storageRef(path));
}
