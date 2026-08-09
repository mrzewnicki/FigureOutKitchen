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
  recipeForm: 'Recipes.Form',
  recipeDetail: 'Recipes.Detail',
  recipeFind: 'Recipes.Find',

  calendarTab: 'CalendarTab',
  calendarWeek: 'Calendar.Week',
  calendarDay: 'Calendar.Day',
  calendarMealEdit: 'Calendar.MealEdit',

  shoppingTab: 'ShoppingTab',
  shoppingLists: 'Shopping.Lists',
  shoppingListDetail: 'Shopping.ListDetail',
  shoppingFromRecipes: 'Shopping.FromRecipes',
  shoppingFromPlan: 'Shopping.FromPlan',
  shoppingFinish: 'Shopping.Finish',

  moreTab: 'MoreTab',
  moreHome: 'More.Home',

  productList: 'Products.List',
  productForm: 'Products.Form',

  equipmentList: 'Equipment.List',
  equipmentForm: 'Equipment.Form',

  settings: 'Settings.Home',
  calculators: 'Calculators.Home',
} as const;

export type RouteName = (typeof Routes)[keyof typeof Routes];
