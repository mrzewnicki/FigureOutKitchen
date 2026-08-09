import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {
  useFocusEffect,
  useIsFocused,
  useNavigation,
} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from 'react-native-vision-camera';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {isValidEan, normalizeBarcode} from '@/services/food/barcode';
import {lookupProductByBarcode} from '@/services/food/lookupByBarcode';
import {AppBar, Button, Screen, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {playScanFeedback} from '../feedback/scanFeedback';
import {useBarcodeScanStore} from '../store/useBarcodeScanStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const DEBOUNCE_MS = 1800;

/** Requires linked Vision Camera native modules — load only after availability check. */
export function BarcodeScannerCameraView() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const isFocused = useIsFocused();
  const setLookup = useBarcodeScanStore(state => state.setLookup);

  const {hasPermission, requestPermission} = useCameraPermission();
  const device = useCameraDevice('back');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const lastScanAt = useRef(0);
  const locked = useRef(false);

  useEffect(() => {
    if (!hasPermission) {
      void requestPermission();
    }
  }, [hasPermission, requestPermission]);

  useFocusEffect(
    useCallback(() => {
      locked.current = false;
      setBusy(false);
      setError(undefined);
    }, []),
  );

  const handleBarcode = useCallback(
    async (raw: string) => {
      const now = Date.now();
      if (locked.current || now - lastScanAt.current < DEBOUNCE_MS) {
        return;
      }
      lastScanAt.current = now;

      const barcode = normalizeBarcode(raw);
      if (!isValidEan(barcode)) {
        return;
      }

      locked.current = true;
      setBusy(true);
      setError(undefined);
      playScanFeedback();

      try {
        const result = await lookupProductByBarcode(barcode);
        if (!result.ok) {
          setError(t(`scanner.error.${result.error.code}`));
          locked.current = false;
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
        locked.current = false;
      } finally {
        setBusy(false);
      }
    },
    [navigation, setLookup, t],
  );

  const codeScanner = useCodeScanner({
    codeTypes: ['ean-8', 'ean-13'],
    onCodeScanned: codes => {
      const value = codes[0]?.value;
      if (value) {
        void handleBarcode(value);
      }
    },
  });

  if (!hasPermission) {
    return (
      <Screen>
        <AppBar
          title={t('scanner.camera.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <View style={{gap: theme.spacing.md, padding: theme.spacing.lg}}>
          <Text variant="body">{t('scanner.camera.permissionDenied')}</Text>
          <Button
            label={t('scanner.camera.action.grantPermission')}
            onPress={() => {
              void requestPermission();
            }}
          />
          <Button
            label={t('scanner.camera.action.manual')}
            variant="secondary"
            onPress={() => navigation.navigate(Routes.pantryBarcodeManual)}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <View
        style={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
        }}>
        <AppBar
          title={t('scanner.camera.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
      </View>

      <View style={styles.preview}>
        {device && isFocused ? (
          <Camera
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={isFocused && !busy}
            codeScanner={codeScanner}
          />
        ) : (
          <ActivityIndicator color={theme.colors.primary} />
        )}

        <View style={styles.frame} pointerEvents="none" />

        <View style={styles.footer}>
          {busy ? (
            <ActivityIndicator color={theme.colors.textOnPrimary} />
          ) : null}
          {error ? (
            <Text variant="caption" color="danger">
              {error}
            </Text>
          ) : (
            <Text variant="caption" color="textOnPrimary">
              {t('scanner.camera.hint')}
            </Text>
          )}
          <Button
            label={t('scanner.camera.action.manual')}
            variant="secondary"
            onPress={() => navigation.navigate(Routes.pantryBarcodeManual)}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  frame: {
    width: '70%',
    height: 160,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
    borderRadius: 12,
  },
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    gap: 12,
    alignItems: 'center',
  },
});
