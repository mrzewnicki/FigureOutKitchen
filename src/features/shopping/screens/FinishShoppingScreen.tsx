import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import type {PurchasedEntry} from '@/data/repositories/shoppingRepository';
import {addDaysToIso, isValidIsoDate, toIsoDate} from '@/domain/date/isoDate';
import {formatDecimalInput, parseDecimal} from '@/domain/text/parseNumber';
import {
  Id,
  IsoDate,
  ShoppingListItem,
  StorageLocation,
  STORAGE_LOCATIONS,
  Unit,
} from '@/domain/types';
import {ALL_UNITS} from '@/domain/units/constants';
import {toCanonical} from '@/domain/units/convert';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {
  CONVERSION_ERROR_LABEL_KEY,
  STORAGE_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  DateField,
  QuantityInput,
  Screen,
  Text,
  useToast,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useShoppingStore} from '../store/useShoppingStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

interface PurchaseFormValue {
  amount: string;
  unit: Unit;
  expiry: string;
  storage?: StorageLocation;
}

export function FinishShoppingScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.shoppingFinish>>();
  const {listId} = route.params;
  const toast = useToast();

  const lists = useShoppingStore(state => state.lists);
  const finish = useShoppingStore(state => state.finish);
  const products = useProductsStore(state => state.products);

  const list = useMemo(
    () => lists.find(candidate => candidate.id === listId),
    [listId, lists],
  );

  const checked = useMemo(
    () => (list?.items ?? []).filter(item => item.isChecked),
    [list?.items],
  );

  const today = useMemo(() => toIsoDate(new Date()), []);

  const [values, setValues] = useState<Record<Id, PurchaseFormValue>>({});
  const [amountErrors, setAmountErrors] = useState<Record<Id, string>>({});
  const [expiryErrors, setExpiryErrors] = useState<Record<Id, string>>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  // Wartość początkowa to ilość z listy — zwykle kupuje się dokładnie tyle.
  const valueOf = (item: ShoppingListItem): PurchaseFormValue =>
    values[item.id] ?? {
      amount: formatDecimalInput(item.quantity.amount),
      unit: item.quantity.unit,
      expiry: '',
    };

  const patch = (item: ShoppingListItem, changes: Partial<PurchaseFormValue>) => {
    setValues(current => ({
      ...current,
      [item.id]: {...valueOf(item), ...changes},
    }));
    if (changes.amount !== undefined) {
      setAmountErrors(current => {
        const next = {...current};
        delete next[item.id];
        return next;
      });
    }
    if (changes.expiry !== undefined) {
      setExpiryErrors(current => {
        const next = {...current};
        delete next[item.id];
        return next;
      });
    }
  };

  if (!list) {
    return (
      <Screen scrollable>
        <AppBar
          title={t('shopping.finish.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text variant="body" color="textSecondary">
          {t('shopping.detail.missing')}
        </Text>
      </Screen>
    );
  }

  const productOf = (item: ShoppingListItem) =>
    item.productId
      ? products.find(product => product.id === item.productId)
      : undefined;

  // Nieodznaczone zostają na liście; tekstowe też, nawet jeśli odznaczone.
  const remaining = list.items.filter(item => !item.isChecked);

  /**
   * Do spiżarni wchodzą tylko pozycje z produktem z katalogu. Pozycja tekstowa
   * zostaje na liście — bez produktu nie wiemy, czym jest ani jak ją przeliczyć
   * (docs/06-features/06-shopping.md).
   */
  const submit = async () => {
    const purchased: PurchasedEntry[] = [];
    const leftover: ShoppingListItem[] = [...remaining];
    const nextAmountErrors: Record<Id, string> = {};
    const nextExpiryErrors: Record<Id, string> = {};
    setFormError(undefined);

    for (const item of checked) {
      const product = productOf(item);
      if (!product) {
        leftover.push(item);
        continue;
      }

      const value = valueOf(item);
      const amount = parseDecimal(value.amount);
      if (amount === undefined || amount <= 0) {
        nextAmountErrors[item.id] = t('shopping.finish.error.amount');
        continue;
      }

      const expiryDate: IsoDate | undefined =
        value.expiry.trim().length === 0 ? undefined : value.expiry.trim();
      if (expiryDate && !isValidIsoDate(expiryDate)) {
        nextExpiryErrors[item.id] = t('pantry.addItem.error.expiry');
        continue;
      }

      const quantity = {amount, unit: value.unit};
      const canonical = toCanonical(quantity, product.measurement);
      if (!canonical.ok) {
        nextAmountErrors[item.id] = t(
          CONVERSION_ERROR_LABEL_KEY[canonical.error],
        );
        continue;
      }

      purchased.push({
        item,
        productId: product.id,
        quantity,
        canonical: canonical.value,
        expiryDate,
        storage: value.storage,
      });
    }

    setAmountErrors(nextAmountErrors);
    setExpiryErrors(nextExpiryErrors);
    if (
      Object.keys(nextAmountErrors).length > 0 ||
      Object.keys(nextExpiryErrors).length > 0
    ) {
      return;
    }

    setIsSaving(true);
    const done = await finish({
      listId: list.id,
      purchased,
      remainingItems: leftover,
    });
    setIsSaving(false);

    if (!done) {
      setFormError(t('shopping.finish.error.save'));
      return;
    }

    toast.show({message: t('shopping.finish.done'), tone: 'success'});
    navigation.navigate(Routes.shoppingLists);
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('shopping.finish.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <Text variant="caption" color="textSecondary">
          {t('shopping.finish.description')}
        </Text>

        {checked.length === 0 ? (
          <Text variant="body" color="warning">
            {t('shopping.finish.noChecked')}
          </Text>
        ) : null}

        {checked.map(item => {
          const product = productOf(item);
          const value = valueOf(item);

          return (
            <Card key={item.id}>
              <View style={{gap: theme.spacing.md}}>
                <Text variant="bodyStrong">
                  {product?.name ?? item.freeText ?? ''}
                </Text>

                {!product ? (
                  <>
                    <Badge
                      label={t('recipes.detail.freeText')}
                      tone="info"
                    />
                    <Text variant="caption" color="info">
                      {t('shopping.finish.unresolved')}
                    </Text>
                  </>
                ) : (
                  <>
                    <QuantityInput
                      label={t('pantry.addItem.quantity.label')}
                      amount={value.amount}
                      onAmountChange={amount => patch(item, {amount})}
                      unit={value.unit}
                      onUnitChange={unit => patch(item, {unit})}
                      units={ALL_UNITS}
                      unitLabel={unit => t(UNIT_LABEL_KEY[unit])}
                      unitsLabel={t('pantry.addItem.quantity.unit')}
                      errorText={amountErrors[item.id]}
                    />

                    <DateField
                      label={t('pantry.addItem.expiry.label')}
                      value={value.expiry}
                      helperText={t('pantry.addItem.expiry.helper')}
                      errorText={expiryErrors[item.id]}
                      onChange={expiry => patch(item, {expiry: expiry ?? ''})}
                      shortcuts={[
                        {
                          label: t('pantry.addItem.expiry.inThreeDays'),
                          value: addDaysToIso(today, 3),
                        },
                        {
                          label: t('pantry.addItem.expiry.inWeek'),
                          value: addDaysToIso(today, 7),
                        },
                        {
                          label: t('pantry.addItem.expiry.inMonth'),
                          value: addDaysToIso(today, 30),
                        },
                        {
                          label: t('pantry.addItem.expiry.none'),
                          value: undefined,
                        },
                      ]}
                    />

                    <View style={{gap: theme.spacing.sm}}>
                      <Text variant="caption" color="textSecondary">
                        {t('pantry.addItem.storage.label')}
                      </Text>
                      <ChipRow>
                        {STORAGE_LOCATIONS.map(location => (
                          <Chip
                            key={location}
                            label={t(STORAGE_LABEL_KEY[location])}
                            selected={value.storage === location}
                            onPress={() =>
                              patch(item, {
                                storage:
                                  value.storage === location
                                    ? undefined
                                    : location,
                              })
                            }
                          />
                        ))}
                      </ChipRow>
                    </View>
                  </>
                )}
              </View>
            </Card>
          );
        })}

        {remaining.length > 0 ? (
          <Text variant="caption" color="textSecondary">
            {t('shopping.finish.remaining', {count: remaining.length})}
          </Text>
        ) : null}

        {formError ? (
          <Text variant="caption" color="danger">
            {formError}
          </Text>
        ) : null}

        <Button
          label={t('shopping.finish.action.finish')}
          onPress={() => void submit()}
          loading={isSaving}
          disabled={checked.length === 0}
        />
      </View>
    </Screen>
  );
}
