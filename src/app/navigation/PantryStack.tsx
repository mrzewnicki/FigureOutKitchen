import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {AddInventoryItemScreen} from '@/features/pantry/screens/AddInventoryItemScreen';
import {EditInventoryItemScreen} from '@/features/pantry/screens/EditInventoryItemScreen';
import {PantryListScreen} from '@/features/pantry/screens/PantryListScreen';
import {PantryProductScreen} from '@/features/pantry/screens/PantryProductScreen';
import {IngredientScanReviewScreen} from '@/features/products/screens/IngredientScanReviewScreen';
import {ProductFormScreen} from '@/features/products/screens/ProductFormScreen';
import {BarcodeManualScreen} from '@/features/scanner/screens/BarcodeManualScreen';
import {BarcodeScannerScreen} from '@/features/scanner/screens/BarcodeScannerScreen';
import {ScanResultScreen} from '@/features/scanner/screens/ScanResultScreen';

import {Routes} from './routes';
import type {AppStackParamList} from './types';

const Stack = createNativeStackNavigator<AppStackParamList>();

/**
 * Nagłówki rysujemy sami komponentem `AppBar`, więc systemowy jest wyłączony.
 */
export function PantryStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name={Routes.pantryList} component={PantryListScreen} />
      <Stack.Screen
        name={Routes.pantryAddItem}
        component={AddInventoryItemScreen}
      />
      <Stack.Screen
        name={Routes.pantryProduct}
        component={PantryProductScreen}
      />
      <Stack.Screen
        name={Routes.pantryEditItem}
        component={EditInventoryItemScreen}
      />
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
    </Stack.Navigator>
  );
}
