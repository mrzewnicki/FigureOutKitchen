import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {CalculatorsScreen} from '@/features/calculators/screens/CalculatorsScreen';
import {EquipmentFormScreen} from '@/features/equipment/screens/EquipmentFormScreen';
import {EquipmentListScreen} from '@/features/equipment/screens/EquipmentListScreen';
import {MoreHomeScreen} from '@/features/more/screens/MoreHomeScreen';
import {ProductFormScreen} from '@/features/products/screens/ProductFormScreen';
import {ProductListScreen} from '@/features/products/screens/ProductListScreen';
import {SettingsScreen} from '@/features/settings/screens/SettingsScreen';

import {Routes} from './routes';
import type {AppStackParamList} from './types';

const Stack = createNativeStackNavigator<AppStackParamList>();

export function MoreStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name={Routes.moreHome} component={MoreHomeScreen} />
      <Stack.Screen name={Routes.productList} component={ProductListScreen} />
      <Stack.Screen name={Routes.productForm} component={ProductFormScreen} />
      <Stack.Screen
        name={Routes.equipmentList}
        component={EquipmentListScreen}
      />
      <Stack.Screen
        name={Routes.equipmentForm}
        component={EquipmentFormScreen}
      />
      <Stack.Screen name={Routes.calculators} component={CalculatorsScreen} />
      <Stack.Screen name={Routes.settings} component={SettingsScreen} />
    </Stack.Navigator>
  );
}
