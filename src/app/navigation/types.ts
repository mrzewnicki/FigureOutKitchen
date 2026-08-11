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
 * jest dostępny i ze spiżarni (przy dodawaniu partii), i z „Więcej", a przepisy
 * z zakupów — te same ekrany rejestrujemy w kilku stosach, więc wspólny typ
 * trzyma parametry w jednym miejscu.
 */
export type AppStackParamList = {
  [Routes.pantryList]: undefined;
  [Routes.pantryAddItem]: {productId?: string} | undefined;
  [Routes.pantryProduct]: {productId: string};
  [Routes.pantryEditItem]: {itemId: string};
  [Routes.pantryScanner]: undefined;
  [Routes.pantryBarcodeManual]: undefined;
  [Routes.pantryScanResult]: {barcode: string};

  [Routes.productList]: undefined;
  [Routes.productForm]:
    | {productId?: string; barcode?: string}
    | undefined;
  [Routes.productIngredientScan]:
    | {autoCapture?: boolean; pantryEntry?: boolean}
    | undefined;

  [Routes.equipmentList]: undefined;
  [Routes.equipmentForm]: {equipmentId?: string} | undefined;

  [Routes.recipeList]: undefined;
  [Routes.recipeForm]: {recipeId?: string} | undefined;
  [Routes.recipeDetail]: {recipeId: string};
  [Routes.recipeFind]: undefined;

  [Routes.cookingServings]: {
    recipeId: string;
    plannedMealId?: string;
  };
  [Routes.cookingSession]: undefined;
  [Routes.cookingStepsOverview]: undefined;
  [Routes.cookingFinish]: undefined;

  [Routes.shoppingLists]: undefined;
  [Routes.shoppingListDetail]: {listId: string};
  [Routes.shoppingFromRecipes]: {recipeId?: string} | undefined;
  [Routes.shoppingFromPlan]: {from?: string; to?: string; listId?: string} | undefined;
  [Routes.shoppingFinish]: {listId: string};

  [Routes.settings]: undefined;
  [Routes.dataSources]: undefined;
  [Routes.calculators]: {recipeId?: string} | undefined;

  [Routes.aiSubstitute]:
    | {
        missingName: string;
        amount?: number;
        unit?: string;
        recipeName?: string;
        shoppingListId?: string;
        shoppingItemId?: string;
      }
    | undefined;
  [Routes.aiRecipeSuggest]: undefined;
  [Routes.aiRecipeModify]: {recipeId: string};

  [Routes.moreHome]: undefined;
  [Routes.calendarWeek]: undefined;
  [Routes.calendarDay]: {date: string};
  [Routes.calendarMealEdit]: {
    date: string;
    slotIndex: number;
    mealId?: string;
  };
};

export type RootStackParamList = {
  PinGate: undefined;
  Login: undefined;
  Main: undefined;
};
