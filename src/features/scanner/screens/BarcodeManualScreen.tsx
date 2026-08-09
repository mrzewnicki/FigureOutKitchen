import React, {useState} from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {isValidEan, normalizeBarcode} from '@/services/food/barcode';
import {lookupProductByBarcode} from '@/services/food/lookupByBarcode';
import {AppBar, Button, Screen, Text, TextField} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useBarcodeScanStore} from '../store/useBarcodeScanStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function BarcodeManualScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const setLookup = useBarcodeScanStore(state => state.setLookup);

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

  return (
    <Screen scrollable>
      <AppBar
        title={t('scanner.manual.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.md}}>
        <Text variant="body" color="textSecondary">
          {t('scanner.manual.hint')}
        </Text>

        <TextField
          label={t('scanner.manual.field')}
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          autoCorrect={false}
          placeholder={t('scanner.manual.placeholder')}
        />

        {error ? (
          <Text variant="caption" color="danger">
            {error}
          </Text>
        ) : null}

        <Button
          label={t('scanner.manual.action.lookup')}
          onPress={() => {
            void onLookup();
          }}
          loading={loading}
        />
      </View>
    </Screen>
  );
}
