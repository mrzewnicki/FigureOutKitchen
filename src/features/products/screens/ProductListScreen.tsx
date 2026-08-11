import React, {useMemo, useState} from 'react';
import {ActivityIndicator, FlatList, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Camera, Plus, ScanBarcode} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {matchByName} from '@/domain/search/matchName';
import {Product, ProductCategory, PRODUCT_CATEGORIES} from '@/domain/types';
import {useRegisterSideRailActions} from '@/features/shared/hooks/useRegisterSideRailActions';
import {CATEGORY_ICON} from '@/features/shared/i18n/categoryIcons';
import {
  CATEGORY_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Chip,
  ChipRow,
  EmptyState,
  ListItem,
  Screen,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useIngredientScanStore} from '../store/useIngredientScanStore';
import {useProductsStore} from '../store/useProductsStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function ProductListScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const prepareScan = useIngredientScanStore(state => state.prepareScan);

  const products = useProductsStore(state => state.products);
  const status = useProductsStore(state => state.status);
  const hasError = useProductsStore(state => state.hasError);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ProductCategory | undefined>();
  const [showArchived, setShowArchived] = useState(false);

  const openForm = (productId?: string) =>
    navigation.navigate(
      Routes.productForm,
      productId ? {productId} : undefined,
    );

  useRegisterSideRailActions(
    () => [
      {
        id: 'captureLabel',
        icon: Camera,
        accessibilityLabel: t('products.list.action.captureLabel'),
        onPress: () => {
          prepareScan({});
          navigation.navigate(Routes.productIngredientScan, {
            autoCapture: true,
            pantryEntry: true,
          });
        },
      },
      {
        id: 'scan',
        icon: ScanBarcode,
        accessibilityLabel: t('products.list.action.scan'),
        onPress: () => navigation.navigate(Routes.pantryScanner),
      },
      {
        id: 'add',
        icon: Plus,
        accessibilityLabel: t('products.list.action.add'),
        onPress: () => openForm(),
      },
    ],
    [navigation, prepareScan, t],
  );

  const usedCategories = useMemo(() => {
    const present = new Set(products.map(product => product.category));
    return PRODUCT_CATEGORIES.filter(candidate => present.has(candidate));
  }, [products]);

  const filtered = useMemo(() => {
    const base = products.filter(product => {
      if (!showArchived && product.isArchived) {
        return false;
      }
      return category ? product.category === category : true;
    });

    if (query.trim().length === 0) {
      return base;
    }

    return matchByName(query, base, product => [
      product.name,
      ...product.aliases,
    ]).map(match => match.item);
  }, [category, products, query, showArchived]);

  const renderProduct = ({item}: {item: Product}) => {
    const CategoryIcon = CATEGORY_ICON[item.category];
    return (
      <ListItem
        title={item.name}
        subtitle={[item.brand, t(CATEGORY_LABEL_KEY[item.category])]
          .filter(Boolean)
          .join(' · ')}
        trailingText={t(UNIT_LABEL_KEY[item.defaultUnit])}
        leading={
          <CategoryIcon size={22} color={theme.colors.primary} />
        }
        onPress={() => openForm(item.id)}
      />
    );
  };

  return (
    <Screen padded={false}>
      <View
        style={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
        }}>
        <AppBar
          title={t('products.list.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />

        <TextField
          label={t('products.list.search.label')}
          placeholder={t('products.list.search.placeholder')}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />

        <ChipRow>
          <Chip
            label={t('products.list.filter.all')}
            selected={category === undefined}
            onPress={() => setCategory(undefined)}
          />
          {usedCategories.map(candidate => (
            <Chip
              key={candidate}
              label={t(CATEGORY_LABEL_KEY[candidate])}
              selected={category === candidate}
              onPress={() =>
                setCategory(category === candidate ? undefined : candidate)
              }
            />
          ))}
          <Chip
            label={t('products.list.filter.archived')}
            selected={showArchived}
            onPress={() => setShowArchived(!showArchived)}
          />
        </ChipRow>

        {hasError ? (
          <Text variant="caption" color="danger">
            {t('products.list.error')}
          </Text>
        ) : null}
      </View>

      {status === 'loading' && products.length === 0 ? (
        <View style={{flex: 1, justifyContent: 'center'}}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={product => product.id}
          renderItem={renderProduct}
          contentContainerStyle={
            filtered.length === 0 ? {flexGrow: 1} : undefined
          }
          ListEmptyComponent={
            <EmptyState
              title={
                products.length === 0
                  ? t('products.list.empty.title')
                  : t('products.list.empty.filteredTitle')
              }
              description={
                products.length === 0
                  ? t('products.list.empty.description')
                  : t('products.list.empty.filteredDescription')
              }
              actionLabel={
                products.length === 0
                  ? t('products.list.action.add')
                  : undefined
              }
              onAction={products.length === 0 ? () => openForm() : undefined}
            />
          }
        />
      )}
    </Screen>
  );
}
