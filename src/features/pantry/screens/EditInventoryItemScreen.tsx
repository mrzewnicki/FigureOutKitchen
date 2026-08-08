import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {isValidIsoDate} from '@/domain/date/isoDate';
import {formatDecimalInput, parseDecimal} from '@/domain/text/parseNumber';
import {
  IsoDate,
  StorageLocation,
  STORAGE_LOCATIONS,
  Unit,
} from '@/domain/types';
import {toCanonical} from '@/domain/units/convert';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {formatDateTime} from '@/features/shared/format/date';
import {
  CONVERSION_ERROR_LABEL_KEY,
  STORAGE_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Button,
  Chip,
  QuantityInput,
  Screen,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useInventoryStore} from '../store/useInventoryStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

/**
 * Edycja jednej partii. Zmiana ilości jest korektą inwentaryzacyjną — zapisuje
 * się jako transakcja `ADJUST`, bo historia jest append-only i musi wyjaśniać
 * każdą różnicę stanu (docs/03-data-model.md).
 */
export function EditInventoryItemScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.pantryEditItem>>();
  const {itemId} = route.params;

  const item = useInventoryStore(state => state.itemById(itemId));
  const updateItem = useInventoryStore(state => state.updateItem);
  const removeItem = useInventoryStore(state => state.removeItem);
  const products = useProductsStore(state => state.products);

  const product = useMemo(
    () => products.find(candidate => candidate.id === item?.productId),
    [products, item?.productId],
  );

  const [amount, setAmount] = useState(() =>
    item ? formatDecimalInput(item.quantity.amount) : '',
  );
  const [unit, setUnit] = useState<Unit>(item?.quantity.unit ?? 'g');
  const [expiry, setExpiry] = useState(item?.expiryDate ?? '');
  const [storage, setStorage] = useState<StorageLocation | undefined>(
    item?.storage,
  );
  const [note, setNote] = useState(item?.note ?? '');
  const [error, setError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  if (!item) {
    return (
      <Screen>
        <AppBar
          title={t('pantry.editItem.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text color="textSecondary">{t('pantry.editItem.missing')}</Text>
      </Screen>
    );
  }

  const availableUnits: Unit[] = product?.measurement.package
    ? ['g', 'kg', 'ml', 'l', 'piece', 'package']
    : ['g', 'kg', 'ml', 'l', 'piece'];

  const save = async () => {
    const parsed = parseDecimal(amount);
    if (parsed === undefined || parsed <= 0) {
      setError(t('pantry.editItem.error.amount'));
      return;
    }

    const expiryDate: IsoDate | undefined =
      expiry.trim().length === 0 ? undefined : expiry.trim();
    if (expiryDate && !isValidIsoDate(expiryDate)) {
      setError(t('pantry.addItem.error.expiry'));
      return;
    }

    const canonical = toCanonical(
      {amount: parsed, unit},
      product?.measurement,
    );
    if (!canonical.ok) {
      setError(t(CONVERSION_ERROR_LABEL_KEY[canonical.error]));
      return;
    }

    setIsSaving(true);
    const saved = await updateItem({
      item,
      quantity: {amount: parsed, unit},
      canonical: canonical.value,
      storage,
      expiryDate,
      note,
    });
    setIsSaving(false);

    if (!saved) {
      setError(t('pantry.editItem.error.save'));
      return;
    }

    navigation.goBack();
  };

  const discard = async () => {
    setIsSaving(true);
    const removed = await removeItem(item);
    setIsSaving(false);

    if (!removed) {
      setError(t('pantry.editItem.error.save'));
      return;
    }

    navigation.goBack();
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('pantry.editItem.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <View style={{gap: theme.spacing.xs}}>
          <Text variant="subtitle">
            {product?.name ?? t('pantry.editItem.unknownProduct')}
          </Text>
          <Text variant="caption" color="textSecondary">
            {t('pantry.editItem.addedAt', {
              date: formatDateTime(item.addedAt),
            })}
          </Text>
        </View>

        <QuantityInput
          label={t('pantry.editItem.quantity')}
          amount={amount}
          onAmountChange={setAmount}
          unit={unit}
          onUnitChange={setUnit}
          units={availableUnits}
          unitLabel={value => t(UNIT_LABEL_KEY[value])}
          unitsLabel={t('pantry.addItem.quantity.unit')}
          helperText={t('pantry.editItem.quantityHelper')}
        />

        <TextField
          label={t('pantry.addItem.expiry.label')}
          placeholder={t('pantry.addItem.expiry.placeholder')}
          helperText={t('pantry.addItem.expiry.helper')}
          value={expiry}
          onChangeText={setExpiry}
          autoCorrect={false}
          keyboardType="numbers-and-punctuation"
        />

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="caption" color="textSecondary">
            {t('pantry.addItem.storage.label')}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: theme.spacing.sm,
            }}>
            {STORAGE_LOCATIONS.map(location => (
              <Chip
                key={location}
                label={t(STORAGE_LABEL_KEY[location])}
                selected={storage === location}
                onPress={() =>
                  setStorage(storage === location ? undefined : location)
                }
              />
            ))}
          </View>
        </View>

        <TextField
          label={t('pantry.addItem.note.label')}
          placeholder={t('pantry.addItem.note.placeholder')}
          value={note}
          onChangeText={setNote}
        />

        {error ? (
          <Text variant="caption" color="danger">
            {error}
          </Text>
        ) : null}

        <Button
          label={t('common.action.save')}
          onPress={() => void save()}
          loading={isSaving}
        />

        <Button
          label={t('pantry.editItem.action.discard')}
          variant="danger"
          onPress={() => void discard()}
          disabled={isSaving}
        />

        <Text variant="caption" color="textSecondary">
          {t('pantry.editItem.discardHint')}
        </Text>
      </View>
    </Screen>
  );
}
