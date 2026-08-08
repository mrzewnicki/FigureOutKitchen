/**
 * Stabilne nazwy tras (angielskie). Asystent głosowy mapuje polskie frazy na te
 * identyfikatory — patrz docs/06-features/10-voice-assistant.md. Zmiana nazwy
 * trasy wymaga aktualizacji mapy nawigacji asystenta.
 */
export const Routes = {
  pantryTab: 'PantryTab',
  pantryList: 'Pantry.List',
  pantryAddItem: 'Pantry.AddItem',
  pantryProduct: 'Pantry.Product',
  pantryEditItem: 'Pantry.EditItem',

  recipesTab: 'RecipesTab',
  recipeList: 'Recipes.List',

  calendarTab: 'CalendarTab',
  calendarWeek: 'Calendar.Week',

  shoppingTab: 'ShoppingTab',
  shoppingLists: 'Shopping.Lists',

  moreTab: 'MoreTab',
  moreHome: 'More.Home',

  productList: 'Products.List',
  productForm: 'Products.Form',
} as const;

export type RouteName = (typeof Routes)[keyof typeof Routes];
