import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {AiRecipeModifyScreen} from '@/features/ai/screens/AiRecipeModifyScreen';
import {AiRecipeSuggestScreen} from '@/features/ai/screens/AiRecipeSuggestScreen';
import {AiSubstituteScreen} from '@/features/ai/screens/AiSubstituteScreen';
import {CookingFinishScreen} from '@/features/cooking/screens/CookingFinishScreen';
import {CookingServingsScreen} from '@/features/cooking/screens/CookingServingsScreen';
import {CookingSessionScreen} from '@/features/cooking/screens/CookingSessionScreen';
import {CookingStepsOverviewScreen} from '@/features/cooking/screens/CookingStepsOverviewScreen';
import {IngredientScanReviewScreen} from '@/features/products/screens/IngredientScanReviewScreen';
import {ProductFormScreen} from '@/features/products/screens/ProductFormScreen';
import {FindRecipeScreen} from '@/features/recipes/screens/FindRecipeScreen';
import {RecipeDetailScreen} from '@/features/recipes/screens/RecipeDetailScreen';
import {RecipeFormScreen} from '@/features/recipes/screens/RecipeFormScreen';
import {RecipeListScreen} from '@/features/recipes/screens/RecipeListScreen';
import {ShoppingFromRecipesScreen} from '@/features/shopping/screens/ShoppingFromRecipesScreen';

import {Routes} from './routes';
import type {AppStackParamList} from './types';

const Stack = createNativeStackNavigator<AppStackParamList>();

/**
 * Formularz produktu jest w tym stosie, bo w połowie kreatora przepisu często
 * brakuje produktu w katalogu — szkic przepisu przeżywa wyjście z ekranu, więc
 * użytkownik wraca do tego samego miejsca.
 */
export function RecipesStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name={Routes.recipeList} component={RecipeListScreen} />
      <Stack.Screen name={Routes.recipeForm} component={RecipeFormScreen} />
      <Stack.Screen name={Routes.recipeDetail} component={RecipeDetailScreen} />
      <Stack.Screen name={Routes.recipeFind} component={FindRecipeScreen} />
      <Stack.Screen name={Routes.productForm} component={ProductFormScreen} />
      <Stack.Screen
        name={Routes.productIngredientScan}
        component={IngredientScanReviewScreen}
      />
      <Stack.Screen
        name={Routes.shoppingFromRecipes}
        component={ShoppingFromRecipesScreen}
      />
      <Stack.Screen
        name={Routes.aiRecipeSuggest}
        component={AiRecipeSuggestScreen}
      />
      <Stack.Screen
        name={Routes.aiRecipeModify}
        component={AiRecipeModifyScreen}
      />
      <Stack.Screen name={Routes.aiSubstitute} component={AiSubstituteScreen} />
      <Stack.Screen
        name={Routes.cookingServings}
        component={CookingServingsScreen}
      />
      <Stack.Screen
        name={Routes.cookingSession}
        component={CookingSessionScreen}
      />
      <Stack.Screen
        name={Routes.cookingStepsOverview}
        component={CookingStepsOverviewScreen}
      />
      <Stack.Screen
        name={Routes.cookingFinish}
        component={CookingFinishScreen}
      />
    </Stack.Navigator>
  );
}
