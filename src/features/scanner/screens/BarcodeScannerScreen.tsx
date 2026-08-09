import React from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {AppBar, Button, Screen, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {isVisionCameraAvailable} from '../visionCameraAvailability';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function BarcodeScannerScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();

  if (!isVisionCameraAvailable()) {
    return (
      <Screen>
        <AppBar
          title={t('scanner.camera.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <View style={{gap: theme.spacing.md, padding: theme.spacing.lg}}>
          <Text variant="body">{t('scanner.camera.nativeUnavailable')}</Text>
          <Button
            label={t('scanner.camera.action.manual')}
            onPress={() => navigation.navigate(Routes.pantryBarcodeManual)}
          />
        </View>
      </Screen>
    );
  }

  // Load only when native modules exist — static import would crash at module eval.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const {BarcodeScannerCameraView} =
    require('./BarcodeScannerCameraView') as typeof import('./BarcodeScannerCameraView');

  return <BarcodeScannerCameraView />;
}
