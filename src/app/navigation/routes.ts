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
  pantryScanner: 'Pantry.Scanner',
  pantryBarcodeManual: 'Pantry.BarcodeManual',
  pantryScanResult: 'Pantry.ScanResult',

  recipesTab: 'RecipesTab',
  recipeList: 'Recipes.List',
  recipeForm: 'Recipes.Form',
  recipeDetail: 'Recipes.Detail',
  recipeFind: 'Recipes.Find',

  cookingServings: 'Cooking.Servings',
  cookingSession: 'Cooking.Session',
  cookingStepsOverview: 'Cooking.StepsOverview',
  cookingFinish: 'Cooking.Finish',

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
  productIngredientScan: 'Products.IngredientScan',

  equipmentList: 'Equipment.List',
  equipmentForm: 'Equipment.Form',

  settings: 'Settings.Home',
  dataSources: 'Settings.DataSources',
  calculators: 'Calculators.Home',

  aiSubstitute: 'Ai.Substitute',
  aiRecipeSuggest: 'Ai.RecipeSuggest',
  aiRecipeModify: 'Ai.RecipeModify',
} as const;

export type RouteName = (typeof Routes)[keyof typeof Routes];
