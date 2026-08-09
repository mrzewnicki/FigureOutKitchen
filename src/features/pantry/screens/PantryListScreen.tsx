import React, {useMemo, useState} from 'react';
import {ActivityIndicator, FlatList, Pressable, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Plus, ScanBarcode} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {matchByName} from '@/domain/search/matchName';
import {
  AppBar,
  Badge,
  Chip,
  EmptyState,
  ListItem,
  Screen,
  Text,
  TextField,
} from '@/ui/components';
import {minTouchSize, useTheme} from '@/ui/theme';
import {formatQuantity} from '@/features/shared/format/quantity';
import {
  CATEGORY_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';

import {PantryEntry, usePantryStock} from '../hooks/usePantryStock';

type Filter = 'all' | 'expiring' | 'expired';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function PantryListScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();

  const {entries, isLoading, hasError} = usePantryStock();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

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
  const openScanner = () => navigation.navigate(Routes.pantryScanner);

  const renderEntry = ({item}: {item: PantryEntry}) => {
    const unitLabel = t(UNIT_LABEL_KEY[item.stock.canonical.unit]);
    const badge = expiryBadge(item);

    return (
      <ListItem
        title={item.product.name}
        subtitle={t(CATEGORY_LABEL_KEY[item.product.category])}
        trailingText={formatQuantity(item.stock.canonical, unitLabel)}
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
        <AppBar
          title={t('pantry.list.title')}
          trailing={
            <View style={{flexDirection: 'row', alignItems: 'center'}}>
              <Pressable
                onPress={openScanner}
                accessibilityRole="button"
                accessibilityLabel={t('pantry.list.action.scan')}
                style={{
                  width: minTouchSize,
                  height: minTouchSize,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <ScanBarcode size={24} color={theme.colors.primary} />
              </Pressable>
              <Pressable
                onPress={openAddItem}
                accessibilityRole="button"
                accessibilityLabel={t('pantry.list.action.addItem')}
                style={{
                  width: minTouchSize,
                  height: minTouchSize,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Plus size={24} color={theme.colors.primary} />
              </Pressable>
            </View>
          }
        />

        <TextField
          label={t('pantry.list.search.label')}
          placeholder={t('pantry.list.search.placeholder')}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />

        <View
          style={{
            flexDirection: 'row',
            gap: theme.spacing.sm,
            paddingVertical: theme.spacing.md,
          }}>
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
        </View>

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
