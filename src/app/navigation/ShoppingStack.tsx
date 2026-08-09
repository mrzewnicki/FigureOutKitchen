import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {AiSubstituteScreen} from '@/features/ai/screens/AiSubstituteScreen';
import {RecipeDetailScreen} from '@/features/recipes/screens/RecipeDetailScreen';
import {FinishShoppingScreen} from '@/features/shopping/screens/FinishShoppingScreen';
import {ShoppingFromPlanScreen} from '@/features/shopping/screens/ShoppingFromPlanScreen';
import {ShoppingFromRecipesScreen} from '@/features/shopping/screens/ShoppingFromRecipesScreen';
import {ShoppingListDetailScreen} from '@/features/shopping/screens/ShoppingListDetailScreen';
import {ShoppingListsScreen} from '@/features/shopping/screens/ShoppingListsScreen';

import {Routes} from './routes';
import type {AppStackParamList} from './types';

const Stack = createNativeStackNavigator<AppStackParamList>();

export function ShoppingStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name={Routes.shoppingLists} component={ShoppingListsScreen} />
      <Stack.Screen
        name={Routes.shoppingListDetail}
        component={ShoppingListDetailScreen}
      />
      <Stack.Screen
        name={Routes.shoppingFromRecipes}
        component={ShoppingFromRecipesScreen}
      />
      <Stack.Screen
        name={Routes.shoppingFromPlan}
        component={ShoppingFromPlanScreen}
      />
      <Stack.Screen
        name={Routes.shoppingFinish}
        component={FinishShoppingScreen}
      />
      <Stack.Screen name={Routes.recipeDetail} component={RecipeDetailScreen} />
      <Stack.Screen name={Routes.aiSubstitute} component={AiSubstituteScreen} />
    </Stack.Navigator>
  );
}
