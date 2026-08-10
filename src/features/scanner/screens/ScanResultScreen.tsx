import React, {useMemo, useRef, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {findProductByBarcode} from '@/domain/products/findByBarcode';
import {normalize} from '@/domain/search/normalize';
import {Product, ProductDraft, SCHEMA_VERSION} from '@/domain/types';
import {ProductPickerSheet} from '@/features/products/components/ProductPickerSheet';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {
  AppBar,
  Button,
  Screen,
  Text,
  useToast,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useBarcodeScanStore} from '../store/useBarcodeScanStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const SOURCE_KEY = {
  catalog: 'scanner.result.source.catalog',
  foodCache: 'scanner.result.source.foodCache',
  off: 'scanner.result.source.off',
  usda: 'scanner.result.source.usda',
  none: 'scanner.result.source.none',
} as const;

function productFromDraft(id: string, draft: ProductDraft): Product {
  const now = new Date();
  return {
    ...draft,
    id,
    nameNormalized: normalize(draft.name),
    createdAt: now,
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
  };
}

export function ScanResultScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.pantryScanResult>>();
  const toast = useToast();

  const lastLookup = useBarcodeScanStore(state => state.lastLookup);
  const setLookup = useBarcodeScanStore(state => state.setLookup);
  const setPendingPantryProductId = useBarcodeScanStore(
    state => state.setPendingPantryProductId,
  );
  const getOrCreateByBarcode = useProductsStore(
    state => state.getOrCreateByBarcode,
  );
  const updateProduct = useProductsStore(state => state.update);
  const products = useProductsStore(state => state.products);

  const [linking, setLinking] = useState(false);
  const [busy, setBusy] = useState(false);
  const actionLock = useRef(false);

  const barcode = route.params.barcode;
  const lookup =
    lastLookup?.barcode === barcode ? lastLookup : undefined;

  const title = useMemo(() => {
    if (lookup?.product) {
      return lookup.product.name;
    }
    if (lookup?.draft) {
      return lookup.draft.name;
    }
    return t('scanner.result.unknownTitle');
  }, [lookup, t]);

  const ensureProductId = async (): Promise<string | undefined> => {
    if (lookup?.product) {
      return lookup.product.id;
    }

    const existing = findProductByBarcode(products, barcode);
    if (existing) {
      setLookup({
        barcode,
        source: 'catalog',
        product: existing,
      });
      return existing.id;
    }

    if (!lookup?.draft) {
      return undefined;
    }

    const draft: ProductDraft = {
      ...lookup.draft,
      barcodes: Array.from(
        new Set([...(lookup.draft.barcodes ?? []), barcode]),
      ),
    };
    const productId = await getOrCreateByBarcode(barcode, draft);
    if (!productId) {
      return undefined;
    }

    const created =
      findProductByBarcode(
        useProductsStore.getState().products,
        barcode,
      ) ?? productFromDraft(productId, draft);

    setLookup({
      barcode,
      source: 'catalog',
      product: created,
    });
    return productId;
  };

  const onAddToPantry = async () => {
    if (actionLock.current) {
      return;
    }
    actionLock.current = true;
    setBusy(true);
    try {
      if (lookup?.source === 'none' || (!lookup?.product && !lookup?.draft)) {
        navigation.navigate(Routes.productForm, {barcode});
        return;
      }
      const productId = await ensureProductId();
      if (!productId) {
        toast.show({message: t('scanner.error.saveProduct'), tone: 'danger'});
        return;
      }
      setPendingPantryProductId(productId);
      navigation.navigate(Routes.pantryAddItem, {productId});
    } finally {
      setBusy(false);
      actionLock.current = false;
    }
  };

  const onCreateManual = () => {
    navigation.navigate(Routes.productForm, {barcode});
  };

  const onLinkToProduct = async (productId: string) => {
    if (actionLock.current) {
      return;
    }
    const product = products.find(item => item.id === productId);
    if (!product) {
      return;
    }
    actionLock.current = true;
    setBusy(true);
    try {
      const barcodes = Array.from(new Set([...product.barcodes, barcode]));
      const ok = await updateProduct(productId, {...product, barcodes});
      if (!ok) {
        toast.show({message: t('scanner.error.saveProduct'), tone: 'danger'});
        return;
      }
      const linked = {...product, barcodes};
      setLookup({
        barcode,
        source: 'catalog',
        product: linked,
      });
      toast.show({message: t('scanner.result.linked'), tone: 'success'});
      setLinking(false);
      setPendingPantryProductId(productId);
      navigation.navigate(Routes.pantryAddItem, {productId});
    } finally {
      setBusy(false);
      actionLock.current = false;
    }
  };

  const onScanNext = () => {
    navigation.navigate(Routes.pantryScanner);
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('scanner.result.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.md}}>
        <Text variant="subtitle">{title}</Text>
        <Text variant="caption" color="textSecondary">
          {t('scanner.result.barcode', {code: barcode})}
        </Text>
        {lookup ? (
          <Text variant="caption" color="textSecondary">
            {t(SOURCE_KEY[lookup.source])}
          </Text>
        ) : (
          <Text variant="caption" color="danger">
            {t('scanner.result.stale')}
          </Text>
        )}

        {lookup?.draft?.source.confidence === 'low' ||
        lookup?.draft?.source.confidence === 'medium' ? (
          <Text variant="caption" color="warning">
            {t('scanner.result.verifyNutrition')}
          </Text>
        ) : null}

        <Button
          label={t('scanner.result.action.addToPantry')}
          onPress={() => {
            void onAddToPantry();
          }}
          loading={busy}
        />
        <Button
          label={t('scanner.result.action.linkExisting')}
          variant="secondary"
          onPress={() => setLinking(true)}
        />
        <Button
          label={t('scanner.result.action.createManual')}
          variant="secondary"
          onPress={onCreateManual}
        />
        <Button
          label={t('scanner.result.action.scanNext')}
          variant="secondary"
          onPress={onScanNext}
        />
      </View>

      <ProductPickerSheet
        visible={linking}
        title={t('scanner.result.action.linkExisting')}
        onClose={() => setLinking(false)}
        onSelect={product => {
          void onLinkToProduct(product.id);
        }}
      />
    </Screen>
  );
}
