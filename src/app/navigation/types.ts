import {Routes} from './routes';

export type MainTabsParamList = {
  [Routes.pantryTab]: undefined;
  [Routes.recipesTab]: undefined;
  [Routes.calendarTab]: undefined;
  [Routes.shoppingTab]: undefined;
  [Routes.moreTab]: undefined;
};

/**
 * Jedna lista parametrów dla wszystkich stosów w zakładkach. Katalog produktów
 * jest dostępny i ze spiżarni (przy dodawaniu partii), i z „Więcej", więc te
 * same ekrany rejestrujemy w dwóch stosach — wspólny typ trzyma parametry
 * w jednym miejscu.
 */
export type AppStackParamList = {
  [Routes.pantryList]: undefined;
  [Routes.pantryAddItem]: {productId?: string} | undefined;
  [Routes.pantryProduct]: {productId: string};
  [Routes.pantryEditItem]: {itemId: string};
  [Routes.productList]: undefined;
  [Routes.productForm]: {productId?: string} | undefined;
  [Routes.moreHome]: undefined;
  [Routes.recipeList]: undefined;
  [Routes.calendarWeek]: undefined;
  [Routes.shoppingLists]: undefined;
};

export type RootStackParamList = {
  PinGate: undefined;
  Login: undefined;
  Main: undefined;
};
