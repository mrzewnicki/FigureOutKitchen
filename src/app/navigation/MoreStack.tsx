import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {AddInventoryItemScreen} from '@/features/pantry/screens/AddInventoryItemScreen';
import {AiRecipeModifyScreen} from '@/features/ai/screens/AiRecipeModifyScreen';
import {AiRecipeSuggestScreen} from '@/features/ai/screens/AiRecipeSuggestScreen';
import {AiSubstituteScreen} from '@/features/ai/screens/AiSubstituteScreen';
import {CalculatorsScreen} from '@/features/calculators/screens/CalculatorsScreen';
import {EquipmentFormScreen} from '@/features/equipment/screens/EquipmentFormScreen';
import {EquipmentListScreen} from '@/features/equipment/screens/EquipmentListScreen';
import {MoreHomeScreen} from '@/features/more/screens/MoreHomeScreen';
import {IngredientScanReviewScreen} from '@/features/products/screens/IngredientScanReviewScreen';
import {ProductFormScreen} from '@/features/products/screens/ProductFormScreen';
import {ProductListScreen} from '@/features/products/screens/ProductListScreen';
import {BarcodeManualScreen} from '@/features/scanner/screens/BarcodeManualScreen';
import {BarcodeScannerScreen} from '@/features/scanner/screens/BarcodeScannerScreen';
import {ScanResultScreen} from '@/features/scanner/screens/ScanResultScreen';
import {DataSourcesScreen} from '@/features/settings/screens/DataSourcesScreen';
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
        name={Routes.productIngredientScan}
        component={IngredientScanReviewScreen}
      />
      <Stack.Screen
        name={Routes.pantryScanner}
        component={BarcodeScannerScreen}
      />
      <Stack.Screen
        name={Routes.pantryBarcodeManual}
        component={BarcodeManualScreen}
      />
      <Stack.Screen
        name={Routes.pantryScanResult}
        component={ScanResultScreen}
      />
      <Stack.Screen
        name={Routes.pantryAddItem}
        component={AddInventoryItemScreen}
      />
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
      <Stack.Screen name={Routes.dataSources} component={DataSourcesScreen} />
      <Stack.Screen name={Routes.aiSubstitute} component={AiSubstituteScreen} />
      <Stack.Screen
        name={Routes.aiRecipeSuggest}
        component={AiRecipeSuggestScreen}
      />
      <Stack.Screen
        name={Routes.aiRecipeModify}
        component={AiRecipeModifyScreen}
      />
    </Stack.Navigator>
  );
}
