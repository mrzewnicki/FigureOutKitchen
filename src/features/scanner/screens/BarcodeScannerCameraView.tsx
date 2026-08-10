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
import {Search} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {isValidEan, normalizeBarcode} from '@/services/food/barcode';
import {lookupProductByBarcode} from '@/services/food/lookupByBarcode';
import {AppBar, Button, IconButton, Screen, Text, TextField} from '@/ui/components';
import {useSideActionRailInsets} from '@/ui/components/SideActionRail';
import {minTouchSize, useTheme} from '@/ui/theme';

import {playScanFeedback} from '../feedback/scanFeedback';
import {useBarcodeScanStore} from '../store/useBarcodeScanStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const DEBOUNCE_MS = 1800;

/** Requires linked Vision Camera native modules — load only after availability check. */
export function BarcodeScannerCameraView() {
  const {t} = useTranslation();
  const theme = useTheme();
  const {buttonGutter, controlsSide} = useSideActionRailInsets();
  const navigation = useNavigation<Navigation>();
  const isFocused = useIsFocused();
  const setLookup = useBarcodeScanStore(state => state.setLookup);

  const {hasPermission, requestPermission} = useCameraPermission();
  const device = useCameraDevice('back');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [fieldFocused, setFieldFocused] = useState(false);
  const lastScanAt = useRef(0);
  const locked = useRef(false);

  /** Lupa po stronie przeciwnej do szyny — pole EAN zajmuje resztę szerokości. */
  const searchOnLeft = controlsSide === 'right';
  const footerPaddingStyle = {
    paddingLeft: searchOnLeft ? theme.spacing.md : buttonGutter,
    paddingRight: searchOnLeft ? buttonGutter : theme.spacing.md,
  };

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
      setCode('');
      setFieldFocused(false);
    }, []),
  );

  const runLookup = useCallback(
    async (raw: string, fromScanner: boolean) => {
      const barcode = normalizeBarcode(raw);
      if (!isValidEan(barcode)) {
        setError(t('scanner.error.invalidBarcode'));
        return;
      }

      locked.current = true;
      setBusy(true);
      setError(undefined);
      setCode(barcode);
      if (fromScanner) {
        playScanFeedback();
      }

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

  const handleBarcode = useCallback(
    async (raw: string) => {
      if (fieldFocused) {
        return;
      }
      const now = Date.now();
      if (locked.current || now - lastScanAt.current < DEBOUNCE_MS) {
        return;
      }
      lastScanAt.current = now;

      const barcode = normalizeBarcode(raw);
      if (!isValidEan(barcode)) {
        return;
      }

      await runLookup(barcode, true);
    },
    [fieldFocused, runLookup],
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

  const lookupControl = busy ? (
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
        void runLookup(code, false);
      }}
      accessibilityLabel={t('scanner.camera.action.lookup')}
    />
  );

  const codeField = (
    <View style={{alignSelf: 'stretch', width: '100%', gap: theme.spacing.xs}}>
      <Text variant="caption" color="textSecondary">
        {t('scanner.camera.field')}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: theme.spacing.sm,
        }}>
        {searchOnLeft ? lookupControl : null}
        <TextField
          value={code}
          onChangeText={value => {
            setCode(value);
            setError(undefined);
          }}
          onFocus={() => setFieldFocused(true)}
          onBlur={() => setFieldFocused(false)}
          keyboardType="number-pad"
          autoCorrect={false}
          placeholder={t('scanner.camera.placeholder')}
          errorText={error}
          accessibilityLabel={t('scanner.camera.field')}
          style={{flex: 1, minWidth: 0}}
          onSubmitEditing={() => {
            void runLookup(code, false);
          }}
          returnKeyType="search"
        />
        {searchOnLeft ? null : lookupControl}
      </View>
    </View>
  );

  if (!hasPermission) {
    return (
      <Screen scrollable>
        <AppBar
          title={t('scanner.camera.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <View style={{gap: theme.spacing.md}}>
          <Text variant="body">{t('scanner.camera.permissionDenied')}</Text>
          <Button
            label={t('scanner.camera.action.grantPermission')}
            onPress={() => {
              void requestPermission();
            }}
          />
          {codeField}
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false} edges={['top']}>
      <View style={{flex: 1}}>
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
              isActive={isFocused && !busy && !fieldFocused}
              codeScanner={codeScanner}
            />
          ) : (
            <ActivityIndicator color={theme.colors.primary} />
          )}

          <View style={styles.frame} pointerEvents="none" />
        </View>

        <View
          style={{
            gap: theme.spacing.sm,
            ...footerPaddingStyle,
            paddingTop: theme.spacing.md,
            paddingBottom: theme.spacing.md,
            backgroundColor: theme.colors.surface,
            borderTopWidth: 1,
            borderTopColor: theme.colors.outline,
          }}>
          {busy ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : (
            <Text variant="caption" color="textSecondary">
              {t('scanner.camera.hint')}
            </Text>
          )}
          {codeField}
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
});
