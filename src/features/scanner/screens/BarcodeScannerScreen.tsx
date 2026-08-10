import React, {useState} from 'react';
import {ActivityIndicator, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Search} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {isValidEan, normalizeBarcode} from '@/services/food/barcode';
import {lookupProductByBarcode} from '@/services/food/lookupByBarcode';
import {AppBar, IconButton, Screen, Text, TextField} from '@/ui/components';
import {useSideActionRailInsets} from '@/ui/components/SideActionRail';
import {minTouchSize, useTheme} from '@/ui/theme';

import {useBarcodeScanStore} from '../store/useBarcodeScanStore';
import {isVisionCameraAvailable} from '../visionCameraAvailability';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function BarcodeScannerScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const setLookup = useBarcodeScanStore(state => state.setLookup);
  const {buttonGutter, controlsSide} = useSideActionRailInsets();
  const searchOnLeft = controlsSide === 'right';

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  const onLookup = async () => {
    const barcode = normalizeBarcode(code);
    if (!isValidEan(barcode)) {
      setError(t('scanner.error.invalidBarcode'));
      return;
    }

    setLoading(true);
    setError(undefined);
    try {
      const result = await lookupProductByBarcode(barcode);
      if (!result.ok) {
        setError(t(`scanner.error.${result.error.code}`));
        return;
      }

      setLookup({
        barcode,
        source: result.value.source,
        product: result.value.product,
        draft: result.value.draft,
        externalId: result.value.externalId,
      });
      navigation.navigate(Routes.pantryScanResult, {barcode});
    } catch {
      setError(t('scanner.error.network'));
    } finally {
      setLoading(false);
    }
  };

  if (!isVisionCameraAvailable()) {
    return (
      <Screen scrollable>
        <AppBar
          title={t('scanner.camera.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <View style={{gap: theme.spacing.md}}>
          <Text variant="body">{t('scanner.camera.nativeUnavailable')}</Text>
          <View style={{gap: theme.spacing.xs}}>
            <Text variant="caption" color="textSecondary">
              {t('scanner.camera.field')}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: theme.spacing.sm,
                paddingLeft: searchOnLeft ? 0 : buttonGutter,
                paddingRight: searchOnLeft ? buttonGutter : 0,
              }}>
              {searchOnLeft ? (
                loading ? (
                  <View
                    style={{
                      width: minTouchSize,
                      height: minTouchSize,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <ActivityIndicator color={theme.colors.primary} />
                  </View>
                ) : (
                  <IconButton
                    icon={Search}
                    onPress={() => {
                      void onLookup();
                    }}
                    accessibilityLabel={t('scanner.camera.action.lookup')}
                  />
                )
              ) : null}
              <TextField
                value={code}
                onChangeText={value => {
                  setCode(value);
                  setError(undefined);
                }}
                keyboardType="number-pad"
                autoCorrect={false}
                placeholder={t('scanner.camera.placeholder')}
                errorText={error}
                accessibilityLabel={t('scanner.camera.field')}
                style={{flex: 1, minWidth: 0}}
                onSubmitEditing={() => {
                  void onLookup();
                }}
                returnKeyType="search"
              />
              {searchOnLeft ? null : loading ? (
                <View
                  style={{
                    width: minTouchSize,
                    height: minTouchSize,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <ActivityIndicator color={theme.colors.primary} />
                </View>
              ) : (
                <IconButton
                  icon={Search}
                  onPress={() => {
                    void onLookup();
                  }}
                  accessibilityLabel={t('scanner.camera.action.lookup')}
                />
              )}
            </View>
          </View>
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
