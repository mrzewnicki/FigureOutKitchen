/**
 * Ścieżki kolekcji wg docs/03-data-model.md. Trzymamy je w jednym miejscu,
 * bo te same nazwy występują w regułach bezpieczeństwa i w indeksach
 * (`firebase/firestore.rules`, `firebase/firestore.indexes.json`).
 */
export const CollectionName = {
  products: 'products',
  inventoryItems: 'inventoryItems',
  inventoryTransactions: 'inventoryTransactions',
  equipment: 'equipment',
  recipes: 'recipes',
  plannedMeals: 'plannedMeals',
  shoppingLists: 'shoppingLists',
  aiRequests: 'aiRequests',
} as const;

export type CollectionKey = keyof typeof CollectionName;

export function userPath(uid: string): string {
  return `users/${uid}`;
}

export function collectionPath(uid: string, key: CollectionKey): string {
  return `${userPath(uid)}/${CollectionName[key]}`;
}

export function documentPath(
  uid: string,
  key: CollectionKey,
  id: string,
): string {
  return `${collectionPath(uid, key)}/${id}`;
}
