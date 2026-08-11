import React, {useMemo, useState} from 'react';
import {ActivityIndicator, FlatList, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Camera, Plus, ScanBarcode} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {matchByName} from '@/domain/search/matchName';
import {
  AppBar,
  Badge,
  Chip,
  ChipRow,
  EmptyState,
  ListItem,
  Screen,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';
import {formatQuantity} from '@/features/shared/format/quantity';
import {useRegisterSideRailActions} from '@/features/shared/hooks/useRegisterSideRailActions';
import {CATEGORY_ICON} from '@/features/shared/i18n/categoryIcons';
import {
  CATEGORY_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {useIngredientScanStore} from '@/features/products/store/useIngredientScanStore';

import {PantryEntry, usePantryStock} from '../hooks/usePantryStock';

type Filter = 'all' | 'expiring' | 'expired';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function PantryListScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const prepareScan = useIngredientScanStore(state => state.prepareScan);

  const {entries, isLoading, hasError} = usePantryStock();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  useRegisterSideRailActions(
    () => [
      {
        id: 'captureLabel',
        icon: Camera,
        accessibilityLabel: t('pantry.list.action.captureLabel'),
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
        accessibilityLabel: t('pantry.list.action.scan'),
        onPress: () => navigation.navigate(Routes.pantryScanner),
      },
      {
        id: 'add',
        icon: Plus,
        accessibilityLabel: t('pantry.list.action.addItem'),
        onPress: () => navigation.navigate(Routes.pantryAddItem),
      },
    ],
    [navigation, prepareScan, t],
  );

  const filtered = useMemo(() => {
    const byUrgency = entries.filter(entry => {
      if (filter === 'expiring') {
        return entry.urgency === 'warning' || entry.urgency === 'expired';
      }
      if (filter === 'expired') {
        return entry.urgency === 'expired';
      }
      return true;
    });

    if (query.trim().length === 0) {
      return byUrgency;
    }

    return matchByName(query, byUrgency, entry => [
      entry.product.name,
      ...entry.product.aliases,
    ]).map(match => match.item);
  }, [entries, filter, query]);

  const openAddItem = () => navigation.navigate(Routes.pantryAddItem);

  const renderEntry = ({item}: {item: PantryEntry}) => {
    const unitLabel = t(UNIT_LABEL_KEY[item.stock.canonical.unit]);
    const badge = expiryBadge(item);
    const CategoryIcon = CATEGORY_ICON[item.product.category];

    return (
      <ListItem
        title={item.product.name}
        subtitle={t(CATEGORY_LABEL_KEY[item.product.category])}
        trailingText={formatQuantity(item.stock.canonical, unitLabel)}
        leading={
          <CategoryIcon size={22} color={theme.colors.primary} />
        }
        trailing={
          badge ? (
            <Badge label={t(badge.labelKey, {count: badge.count})} tone={badge.tone} />
          ) : undefined
        }
        onPress={() =>
          navigation.navigate(Routes.pantryProduct, {
            productId: item.product.id,
          })
        }
      />
    );
  };

  return (
    <Screen padded={false}>
      <View style={{paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg}}>
        <AppBar title={t('pantry.list.title')} />

        <TextField
          label={t('pantry.list.search.label')}
          placeholder={t('pantry.list.search.placeholder')}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />

        <ChipRow>
          <Chip
            label={t('pantry.list.filter.all')}
            selected={filter === 'all'}
            onPress={() => setFilter('all')}
          />
          <Chip
            label={t('pantry.list.filter.expiring')}
            selected={filter === 'expiring'}
            onPress={() => setFilter('expiring')}
          />
          <Chip
            label={t('pantry.list.filter.expired')}
            selected={filter === 'expired'}
            onPress={() => setFilter('expired')}
          />
        </ChipRow>

        {hasError ? (
          <Text variant="caption" color="danger">
            {t('pantry.list.error')}
          </Text>
        ) : null}
      </View>

      {isLoading && entries.length === 0 ? (
        <View style={{flex: 1, justifyContent: 'center'}}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={entry => entry.product.id}
          renderItem={renderEntry}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={
            filtered.length === 0 ? {flexGrow: 1} : undefined
          }
          ListEmptyComponent={
            <EmptyState
              title={
                entries.length === 0
                  ? t('pantry.list.empty.title')
                  : t('pantry.list.empty.filteredTitle')
              }
              description={
                entries.length === 0
                  ? t('pantry.list.empty.description')
                  : t('pantry.list.empty.filteredDescription')
              }
              actionLabel={
                entries.length === 0 ? t('pantry.list.empty.action') : undefined
              }
              onAction={entries.length === 0 ? openAddItem : undefined}
            />
          }
        />
      )}
    </Screen>
  );
}

function Separator() {
  const theme = useTheme();
  return (
    <View
      style={{
        height: 1,
        backgroundColor: theme.colors.outline,
        marginHorizontal: theme.spacing.lg,
      }}
    />
  );
}

type ExpiryBadge = {
  labelKey:
    | 'pantry.expiry.expired'
    | 'pantry.expiry.today'
    | 'pantry.expiry.inDays';
  tone: 'danger' | 'warning';
  count: number;
};

function expiryBadge(entry: PantryEntry): ExpiryBadge | undefined {
  const {status, daysLeft} = entry.expiry;

  if (status === 'expired') {
    return {
      labelKey: 'pantry.expiry.expired',
      tone: 'danger',
      count: Math.abs(daysLeft ?? 0),
    };
  }

  if (status === 'warning') {
    return daysLeft === 0
      ? {labelKey: 'pantry.expiry.today', tone: 'warning', count: 0}
      : {
          labelKey: 'pantry.expiry.inDays',
          tone: 'warning',
          count: daysLeft ?? 0,
        };
  }

  return undefined;
}
