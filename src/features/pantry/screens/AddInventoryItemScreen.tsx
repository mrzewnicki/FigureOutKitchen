import React, {useCallback, useMemo, useState} from 'react';
import {View} from 'react-native';
import {useFocusEffect, useNavigation, useRoute} from '@react-navigation/native';
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import type {RouteProp} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {addDaysToIso, isValidIsoDate, toIsoDate} from '@/domain/date/isoDate';
import {matchByName} from '@/domain/search/matchName';
import {parseDecimal} from '@/domain/text/parseNumber';
import {
  IsoDate,
  Product,
  StorageLocation,
  STORAGE_LOCATIONS,
  Unit,
} from '@/domain/types';
import {toCanonical} from '@/domain/units/convert';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {
  CONVERSION_ERROR_LABEL_KEY,
  STORAGE_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Button,
  Chip,
  ChipRow,
  DateField,
  ListItem,
  QuantityInput,
  Screen,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useInventoryStore} from '../store/useInventoryStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;
type Props = NativeStackScreenProps<
  AppStackParamList,
  typeof Routes.pantryAddItem
>;

/**
 * Jednostki oferowane przy dodawaniu partii. Opakowania i sztuki pokazujemy
 * tylko wtedy, gdy produkt ma dane pozwalające je przeliczyć — inaczej
 * użytkownik zapisałby ilość, której nie da się zsumować ze stanem.
 */
function availableUnits(product: Product): Unit[] {
  const units: Unit[] = ['g', 'kg', 'ml', 'l'];

  if (product.defaultUnit === 'piece' || product.measurement.piece) {
    units.push('piece');
  }
  if (product.measurement.package) {
    units.push('package');
  }

  return units;
}

export function AddInventoryItemScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<AppStackParamList, typeof Routes.pantryAddItem>>();

  const products = useProductsStore(state => state.products);
  const consumeLastCreatedId = useProductsStore(
    state => state.consumeLastCreatedId,
  );
  const addItem = useInventoryStore(state => state.addItem);

  const [productId, setProductId] = useState<string | undefined>(
    route.params?.productId,
  );
  const [search, setSearch] = useState('');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState<Unit>('g');
  const [expiry, setExpiry] = useState('');
  const [storage, setStorage] = useState<StorageLocation | undefined>();
  const [note, setNote] = useState('');
  const [productError, setProductError] = useState<string | undefined>();
  const [amountError, setAmountError] = useState<string | undefined>();
  const [expiryError, setExpiryError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  const today = useMemo(() => toIsoDate(new Date()), []);

  const activeProducts = useMemo(
    () => products.filter(product => !product.isArchived),
    [products],
  );

  const selectProduct = useCallback(
    (product: Product) => {
      setProductId(product.id);
      setUnit(product.defaultUnit === 'package' ? 'g' : product.defaultUnit);
      setProductError(undefined);
    },
    [],
  );

  // Po powrocie z formularza produktu podnosimy właśnie utworzony produkt.
  useFocusEffect(
    useCallback(() => {
      const createdId = consumeLastCreatedId();
      if (!createdId) {
        return;
      }
      const created = products.find(product => product.id === createdId);
      if (created) {
        selectProduct(created);
      } else {
        setProductId(createdId);
      }
    }, [consumeLastCreatedId, products, selectProduct]),
  );

  const product = useMemo(
    () => activeProducts.find(candidate => candidate.id === productId),
    [activeProducts, productId],
  );

  const searchResults = useMemo(() => {
    if (search.trim().length === 0) {
      return activeProducts.slice(0, 15);
    }
    return matchByName(search, activeProducts, candidate => [
      candidate.name,
      ...candidate.aliases,
    ])
      .map(match => match.item)
      .slice(0, 15);
  }, [activeProducts, search]);

  const save = async () => {
    setProductError(undefined);
    setAmountError(undefined);
    setExpiryError(undefined);
    setFormError(undefined);

    if (!product) {
      setProductError(t('pantry.addItem.error.noProduct'));
      return;
    }

    const parsedAmount = parseDecimal(amount);
    if (parsedAmount === undefined || parsedAmount <= 0) {
      setAmountError(t('pantry.addItem.error.amount'));
      return;
    }

    const expiryDate: IsoDate | undefined =
      expiry.trim().length === 0 ? undefined : (expiry.trim() as IsoDate);
    if (expiryDate && !isValidIsoDate(expiryDate)) {
      setExpiryError(t('pantry.addItem.error.expiry'));
      return;
    }

    const canonical = toCanonical(
      {amount: parsedAmount, unit},
      product.measurement,
    );
    if (!canonical.ok) {
      setAmountError(t(CONVERSION_ERROR_LABEL_KEY[canonical.error]));
      return;
    }

    setIsSaving(true);
    const saved = await addItem({
      productId: product.id,
      quantity: {amount: parsedAmount, unit},
      canonical: canonical.value,
      storage,
      expiryDate,
      note: note.trim().length > 0 ? note : undefined,
      transactionType: 'ADD',
      reason: {kind: 'manual'},
    });
    setIsSaving(false);

    if (!saved) {
      setFormError(t('pantry.addItem.error.save'));
      return;
    }

    navigation.goBack();
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('pantry.addItem.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        {product ? (
          <View style={{gap: theme.spacing.sm}}>
            <Text variant="caption" color="textSecondary">
              {t('pantry.addItem.selectedProduct')}
            </Text>
            <Text variant="subtitle">{product.name}</Text>
            <Button
              label={t('pantry.addItem.action.changeProduct')}
              variant="ghost"
              fullWidth={false}
              onPress={() => setProductId(undefined)}
            />
          </View>
        ) : (
          <View style={{gap: theme.spacing.sm}}>
            <TextField
              label={t('pantry.addItem.search.label')}
              placeholder={t('pantry.addItem.search.placeholder')}
              value={search}
              onChangeText={setSearch}
              autoCorrect={false}
              errorText={productError}
            />

            {activeProducts.length === 0 ? (
              <Text variant="caption" color="textSecondary">
                {t('pantry.addItem.noProductsYet')}
              </Text>
            ) : null}

            {searchResults.map(candidate => (
              <ListItem
                key={candidate.id}
                title={candidate.name}
                subtitle={candidate.brand}
                onPress={() => selectProduct(candidate)}
              />
            ))}

            <Button
              label={t('pantry.addItem.action.createProduct')}
              variant="secondary"
              onPress={() => navigation.navigate(Routes.productForm)}
            />
          </View>
        )}

        {product ? (
          <>
            <QuantityInput
              label={t('pantry.addItem.quantity.label')}
              placeholder={t('pantry.addItem.quantity.placeholder')}
              amount={amount}
              onAmountChange={value => {
                setAmount(value);
                setAmountError(undefined);
              }}
              unit={unit}
              onUnitChange={setUnit}
              units={availableUnits(product)}
              unitLabel={value => t(UNIT_LABEL_KEY[value])}
              unitsLabel={t('pantry.addItem.quantity.unit')}
              errorText={amountError}
            />

            <DateField
              label={t('pantry.addItem.expiry.label')}
              value={expiry}
              helperText={t('pantry.addItem.expiry.helper')}
              errorText={expiryError}
              onChange={next => {
                setExpiry(next ?? '');
                setExpiryError(undefined);
              }}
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
                    selected={storage === location}
                    onPress={() =>
                      setStorage(storage === location ? undefined : location)
                    }
                  />
                ))}
              </ChipRow>
            </View>

            <TextField
              label={t('pantry.addItem.note.label')}
              placeholder={t('pantry.addItem.note.placeholder')}
              value={note}
              onChangeText={setNote}
            />

            {formError ? (
              <Text variant="caption" color="danger">
                {formError}
              </Text>
            ) : null}

            <Button
              label={t('common.action.save')}
              onPress={() => void save()}
              loading={isSaving}
            />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

export type AddInventoryItemScreenProps = Props;
