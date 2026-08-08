import React, {useEffect, useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {observeProductHistory} from '@/data/repositories/inventoryRepository';
import {expiryInfo} from '@/domain/inventory/expiry';
import {parseDecimal} from '@/domain/text/parseNumber';
import {InventoryTransaction, Unit} from '@/domain/types';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {formatDateTime, formatIsoDate} from '@/features/shared/format/date';
import {formatAmount, formatQuantity} from '@/features/shared/format/quantity';
import {
  CONVERSION_ERROR_LABEL_KEY,
  STORAGE_LABEL_KEY,
  TRANSACTION_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Badge,
  Button,
  Card,
  ListItem,
  QuantityInput,
  Screen,
  Text,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {usePantryStock} from '../hooks/usePantryStock';
import {useInventoryStore} from '../store/useInventoryStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const HISTORY_LIMIT = 20;

export function PantryProductScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.pantryProduct>>();
  const {productId} = route.params;

  const products = useProductsStore(state => state.products);
  const consume = useInventoryStore(state => state.consume);
  const {entries, today} = usePantryStock();

  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState<Unit>('g');
  const [message, setMessage] = useState<
    {tone: 'danger' | 'info'; text: string} | undefined
  >();
  const [isWorking, setIsWorking] = useState(false);
  const [history, setHistory] = useState<InventoryTransaction[]>([]);

  const product = useMemo(
    () => products.find(candidate => candidate.id === productId),
    [products, productId],
  );

  const entry = useMemo(
    () => entries.find(candidate => candidate.product.id === productId),
    [entries, productId],
  );

  useEffect(() => {
    if (product) {
      setUnit(product.defaultUnit === 'package' ? 'g' : product.defaultUnit);
    }
  }, [product]);

  useEffect(() => {
    const unsubscribe = observeProductHistory(productId, {
      onChange: setHistory,
      onError: error => {
        console.error('Nie udało się odczytać historii produktu:', error);
      },
    });
    return unsubscribe;
  }, [productId]);

  const run = async (type: 'CONSUME' | 'DISCARD') => {
    if (!product) {
      return;
    }

    const parsed = parseDecimal(amount);
    if (parsed === undefined || parsed <= 0) {
      setMessage({tone: 'danger', text: t('pantry.product.error.amount')});
      return;
    }

    setIsWorking(true);
    const outcome = await consume({
      productId,
      quantity: {amount: parsed, unit},
      measurement: product.measurement,
      type,
      reason: {kind: type === 'DISCARD' ? 'expiry' : 'manual'},
    });
    setIsWorking(false);

    if (outcome.kind === 'conversionError') {
      setMessage({
        tone: 'danger',
        text: t(CONVERSION_ERROR_LABEL_KEY[outcome.error]),
      });
      return;
    }

    if (outcome.kind === 'saveError') {
      setMessage({tone: 'danger', text: t('pantry.product.error.save')});
      return;
    }

    if (outcome.kind === 'shortfall') {
      setMessage({
        tone: 'info',
        text: t('pantry.product.shortfall', {
          amount: formatAmount(outcome.plan.shortfallCanonical),
          unit: t(UNIT_LABEL_KEY[outcome.plan.baseUnit]),
        }),
      });
    } else {
      setMessage(undefined);
    }

    setAmount('');
  };

  if (!product) {
    return (
      <Screen>
        <AppBar
          title={t('pantry.product.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text color="textSecondary">{t('pantry.product.missing')}</Text>
      </Screen>
    );
  }

  const availableUnits: Unit[] = product.measurement.package
    ? ['g', 'kg', 'ml', 'l', 'piece', 'package']
    : ['g', 'kg', 'ml', 'l', 'piece'];

  return (
    <Screen scrollable>
      <AppBar
        title={product.name}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <Card>
          <Text variant="caption" color="textSecondary">
            {t('pantry.product.stock')}
          </Text>
          <Text variant="display">
            {entry
              ? formatQuantity(
                  entry.stock.canonical,
                  t(UNIT_LABEL_KEY[entry.stock.canonical.unit]),
                )
              : t('pantry.product.noStock')}
          </Text>
          {entry?.stock.nearestExpiry ? (
            <Text variant="caption" color="textSecondary">
              {t('pantry.product.nearestExpiry', {
                date: formatIsoDate(entry.stock.nearestExpiry),
              })}
            </Text>
          ) : null}
          {entry && entry.stock.unconvertibleBatchIds.length > 0 ? (
            <Badge
              label={t('pantry.product.unconvertible', {
                count: entry.stock.unconvertibleBatchIds.length,
              })}
              tone="info"
            />
          ) : null}
        </Card>

        <View style={{gap: theme.spacing.md}}>
          <Text variant="subtitle">{t('pantry.product.consumeTitle')}</Text>

          <QuantityInput
            label={t('pantry.product.consumeAmount')}
            amount={amount}
            onAmountChange={setAmount}
            unit={unit}
            onUnitChange={setUnit}
            units={availableUnits}
            unitLabel={value => t(UNIT_LABEL_KEY[value])}
            unitsLabel={t('pantry.addItem.quantity.unit')}
          />

          {message ? (
            <Text
              variant="caption"
              color={message.tone === 'danger' ? 'danger' : 'info'}>
              {message.text}
            </Text>
          ) : null}

          <Button
            label={t('pantry.product.action.consume')}
            onPress={() => void run('CONSUME')}
            loading={isWorking}
          />
          <Button
            label={t('pantry.product.action.discard')}
            variant="secondary"
            onPress={() => void run('DISCARD')}
            disabled={isWorking}
          />
          <Button
            label={t('pantry.product.action.addMore')}
            variant="ghost"
            onPress={() =>
              navigation.navigate(Routes.pantryAddItem, {productId})
            }
          />
        </View>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">{t('pantry.product.batchesTitle')}</Text>
          {entry && entry.stock.batches.length > 0 ? (
            entry.stock.batches.map(batch => {
              const info = expiryInfo(batch.expiryDate, today);
              return (
                <ListItem
                  key={batch.id}
                  title={formatQuantity(
                    batch.quantity,
                    t(UNIT_LABEL_KEY[batch.quantity.unit]),
                  )}
                  subtitle={[
                    batch.expiryDate
                      ? t('pantry.product.batchExpiry', {
                          date: formatIsoDate(batch.expiryDate),
                        })
                      : t('pantry.product.batchNoExpiry'),
                    batch.storage ? t(STORAGE_LABEL_KEY[batch.storage]) : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  onPress={() =>
                    navigation.navigate(Routes.pantryEditItem, {
                      itemId: batch.id,
                    })
                  }
                  trailing={
                    info.status === 'expired' ? (
                      <Badge
                        label={t('pantry.expiry.expiredShort')}
                        tone="danger"
                      />
                    ) : info.status === 'warning' ? (
                      <Badge
                        label={t('pantry.expiry.soonShort')}
                        tone="warning"
                      />
                    ) : undefined
                  }
                />
              );
            })
          ) : (
            <Text variant="caption" color="textSecondary">
              {t('pantry.product.noBatches')}
            </Text>
          )}
        </View>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">{t('pantry.product.historyTitle')}</Text>
          {history.length === 0 ? (
            <Text variant="caption" color="textSecondary">
              {t('pantry.product.noHistory')}
            </Text>
          ) : (
            history.slice(0, HISTORY_LIMIT).map(transaction => (
              <ListItem
                key={transaction.id}
                title={t(TRANSACTION_LABEL_KEY[transaction.type])}
                subtitle={formatDateTime(transaction.occurredAt)}
                trailingText={formatQuantity(
                  transaction.canonical,
                  t(UNIT_LABEL_KEY[transaction.canonical.unit]),
                )}
              />
            ))
          )}
        </View>
      </View>
    </Screen>
  );
}
