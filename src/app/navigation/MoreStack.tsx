import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {MoreHomeScreen} from '@/features/more/screens/MoreHomeScreen';
import {ProductFormScreen} from '@/features/products/screens/ProductFormScreen';
import {ProductListScreen} from '@/features/products/screens/ProductListScreen';

import {Routes} from './routes';
import type {AppStackParamList} from './types';

const Stack = createNativeStackNavigator<AppStackParamList>();

export function MoreStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name={Routes.moreHome} component={MoreHomeScreen} />
      <Stack.Screen name={Routes.productList} component={ProductListScreen} />
      <Stack.Screen name={Routes.productForm} component={ProductFormScreen} />
    </Stack.Navigator>
  );
}
