import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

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
        name={Routes.shoppingFromRecipes}
        component={ShoppingFromRecipesScreen}
      />
    </Stack.Navigator>
  );
}
