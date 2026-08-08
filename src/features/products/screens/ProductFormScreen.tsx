import React, {useMemo, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {formatDecimalInput, parseDecimal} from '@/domain/text/parseNumber';
import {
  NutritionBasis,
  NutritionFacts,
  ProductCategory,
  ProductDraft,
  PRODUCT_CATEGORIES,
  ProductMeasurement,
  Unit,
} from '@/domain/types';
import {ALL_UNITS} from '@/domain/units/constants';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {
  CATEGORY_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Button,
  Chip,
  Screen,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useProductsStore} from '../store/useProductsStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

/** Pola liczbowe trzymamy jako tekst, żeby nie gubić przecinka podczas pisania. */
interface NumericFields {
  density: string;
  pieceGrams: string;
  packageAmount: string;
  kcal: string;
  protein: string;
  fat: string;
  carbs: string;
  fiber: string;
  salt: string;
}

const EMPTY_NUMERIC: NumericFields = {
  density: '',
  pieceGrams: '',
  packageAmount: '',
  kcal: '',
  protein: '',
  fat: '',
  carbs: '',
  fiber: '',
  salt: '',
};

export function ProductFormScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.productForm>>();
  const productId = route.params?.productId;

  const products = useProductsStore(state => state.products);
  const createProduct = useProductsStore(state => state.create);
  const updateProduct = useProductsStore(state => state.update);
  const setArchived = useProductsStore(state => state.setArchived);
  const inventoryItems = useInventoryStore(state => state.items);

  const existing = useMemo(
    () => products.find(candidate => candidate.id === productId),
    [products, productId],
  );

  const [name, setName] = useState(existing?.name ?? '');
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [aliases, setAliases] = useState(existing?.aliases.join(', ') ?? '');
  const [category, setCategory] = useState<ProductCategory>(
    existing?.category ?? 'other',
  );
  const [defaultUnit, setDefaultUnit] = useState<Unit>(
    existing?.defaultUnit ?? 'g',
  );
  const [packageUnit, setPackageUnit] = useState<Unit>(
    existing?.measurement.package?.unit ?? 'g',
  );
  const [nutritionBasis, setNutritionBasis] = useState<NutritionBasis>(
    existing?.nutritionBasis ?? 'per_100g',
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [numeric, setNumeric] = useState<NumericFields>(() =>
    existing
      ? {
          density: numberToInput(existing.measurement.density),
          pieceGrams: numberToInput(existing.measurement.piece?.grams),
          packageAmount: numberToInput(existing.measurement.package?.amount),
          kcal: numberToInput(existing.nutrition?.kcal),
          protein: numberToInput(existing.nutrition?.protein),
          fat: numberToInput(existing.nutrition?.fat),
          carbs: numberToInput(existing.nutrition?.carbs),
          fiber: numberToInput(existing.nutrition?.fiber),
          salt: numberToInput(existing.nutrition?.salt),
        }
      : EMPTY_NUMERIC,
  );

  const [error, setError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  const isUsedInPantry = useMemo(
    () => inventoryItems.some(item => item.productId === productId),
    [inventoryItems, productId],
  );

  const setField = (field: keyof NumericFields, value: string) =>
    setNumeric(current => ({...current, [field]: value}));

  const buildDraft = (): ProductDraft | string => {
    if (name.trim().length === 0) {
      return t('products.form.error.name');
    }

    const numbers = {} as Record<keyof NumericFields, number | undefined>;
    for (const [field, raw] of Object.entries(numeric) as [
      keyof NumericFields,
      string,
    ][]) {
      if (raw.trim().length === 0) {
        numbers[field] = undefined;
        continue;
      }
      const parsed = parseDecimal(raw);
      if (parsed === undefined || parsed < 0) {
        return t('products.form.error.number');
      }
      numbers[field] = parsed;
    }

    if (numbers.density !== undefined && numbers.density <= 0) {
      return t('products.form.error.density');
    }

    const measurement: ProductMeasurement = {
      density: numbers.density,
      piece:
        numbers.pieceGrams !== undefined && numbers.pieceGrams > 0
          ? {grams: numbers.pieceGrams}
          : undefined,
      package:
        numbers.packageAmount !== undefined && numbers.packageAmount > 0
          ? {amount: numbers.packageAmount, unit: packageUnit}
          : undefined,
    };

    const nutrition: NutritionFacts = {
      kcal: numbers.kcal,
      protein: numbers.protein,
      fat: numbers.fat,
      carbs: numbers.carbs,
      fiber: numbers.fiber,
      salt: numbers.salt,
    };
    const hasNutrition = Object.values(nutrition).some(
      value => value !== undefined,
    );

    return {
      name: name.trim(),
      brand: brand.trim().length > 0 ? brand.trim() : undefined,
      aliases: aliases
        .split(',')
        .map(alias => alias.trim())
        .filter(Boolean),
      category,
      defaultUnit,
      measurement,
      nutrition: hasNutrition ? nutrition : undefined,
      nutritionBasis,
      barcodes: existing?.barcodes ?? [],
      // Dane wpisane ręcznie — nie podszywamy się pod bazy zewnętrzne.
      source: existing?.source ?? {provider: 'user'},
      tags: existing?.tags ?? [],
      notes: notes.trim().length > 0 ? notes.trim() : undefined,
      isArchived: existing?.isArchived ?? false,
    };
  };

  const save = async () => {
    const draft = buildDraft();
    if (typeof draft === 'string') {
      setError(draft);
      return;
    }

    setError(undefined);
    setIsSaving(true);

    const saved = existing
      ? await updateProduct(existing.id, draft)
      : (await createProduct(draft)) !== undefined;

    setIsSaving(false);

    if (!saved) {
      setError(t('products.form.error.save'));
      return;
    }

    navigation.goBack();
  };

  const toggleArchived = async () => {
    if (!existing) {
      return;
    }
    const done = await setArchived(existing.id, !existing.isArchived);
    if (!done) {
      setError(t('products.form.error.save'));
      return;
    }
    navigation.goBack();
  };

  return (
    <Screen scrollable>
      <AppBar
        title={
          existing ? t('products.form.editTitle') : t('products.form.addTitle')
        }
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <TextField
          label={t('products.form.name.label')}
          placeholder={t('products.form.name.placeholder')}
          value={name}
          onChangeText={setName}
        />

        <TextField
          label={t('products.form.brand.label')}
          value={brand}
          onChangeText={setBrand}
        />

        <TextField
          label={t('products.form.aliases.label')}
          helperText={t('products.form.aliases.helper')}
          value={aliases}
          onChangeText={setAliases}
        />

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="caption" color="textSecondary">
            {t('products.form.category.label')}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: theme.spacing.sm,
            }}>
            {PRODUCT_CATEGORIES.map(candidate => (
              <Chip
                key={candidate}
                label={t(CATEGORY_LABEL_KEY[candidate])}
                selected={category === candidate}
                onPress={() => setCategory(candidate)}
              />
            ))}
          </View>
        </View>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="caption" color="textSecondary">
            {t('products.form.defaultUnit.label')}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{gap: theme.spacing.sm}}>
            {ALL_UNITS.map(candidate => (
              <Chip
                key={candidate}
                label={t(UNIT_LABEL_KEY[candidate])}
                selected={defaultUnit === candidate}
                onPress={() => setDefaultUnit(candidate)}
              />
            ))}
          </ScrollView>
        </View>

        <View style={{gap: theme.spacing.md}}>
          <Text variant="subtitle">{t('products.form.measurement.title')}</Text>
          <Text variant="caption" color="textSecondary">
            {t('products.form.measurement.description')}
          </Text>

          <TextField
            label={t('products.form.measurement.density')}
            helperText={t('products.form.measurement.densityHelper')}
            value={numeric.density}
            onChangeText={value => setField('density', value)}
            keyboardType="decimal-pad"
          />

          <TextField
            label={t('products.form.measurement.pieceGrams')}
            helperText={t('products.form.measurement.pieceHelper')}
            value={numeric.pieceGrams}
            onChangeText={value => setField('pieceGrams', value)}
            keyboardType="decimal-pad"
          />

          <TextField
            label={t('products.form.measurement.packageAmount')}
            helperText={t('products.form.measurement.packageHelper')}
            value={numeric.packageAmount}
            onChangeText={value => setField('packageAmount', value)}
            keyboardType="decimal-pad"
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{gap: theme.spacing.sm}}>
            {ALL_UNITS.filter(candidate => candidate !== 'package').map(
              candidate => (
                <Chip
                  key={candidate}
                  label={t(UNIT_LABEL_KEY[candidate])}
                  selected={packageUnit === candidate}
                  onPress={() => setPackageUnit(candidate)}
                />
              ),
            )}
          </ScrollView>
        </View>

        <View style={{gap: theme.spacing.md}}>
          <Text variant="subtitle">{t('products.form.nutrition.title')}</Text>
          <Text variant="caption" color="textSecondary">
            {t('products.form.nutrition.description')}
          </Text>

          <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
            <Chip
              label={t('products.form.nutrition.per100g')}
              selected={nutritionBasis === 'per_100g'}
              onPress={() => setNutritionBasis('per_100g')}
            />
            <Chip
              label={t('products.form.nutrition.per100ml')}
              selected={nutritionBasis === 'per_100ml'}
              onPress={() => setNutritionBasis('per_100ml')}
            />
          </View>

          <TextField
            label={t('products.form.nutrition.kcal')}
            value={numeric.kcal}
            onChangeText={value => setField('kcal', value)}
            keyboardType="decimal-pad"
          />
          <TextField
            label={t('products.form.nutrition.protein')}
            value={numeric.protein}
            onChangeText={value => setField('protein', value)}
            keyboardType="decimal-pad"
          />
          <TextField
            label={t('products.form.nutrition.fat')}
            value={numeric.fat}
            onChangeText={value => setField('fat', value)}
            keyboardType="decimal-pad"
          />
          <TextField
            label={t('products.form.nutrition.carbs')}
            value={numeric.carbs}
            onChangeText={value => setField('carbs', value)}
            keyboardType="decimal-pad"
          />
          <TextField
            label={t('products.form.nutrition.fiber')}
            value={numeric.fiber}
            onChangeText={value => setField('fiber', value)}
            keyboardType="decimal-pad"
          />
          <TextField
            label={t('products.form.nutrition.salt')}
            value={numeric.salt}
            onChangeText={value => setField('salt', value)}
            keyboardType="decimal-pad"
          />
        </View>

        <TextField
          label={t('products.form.notes.label')}
          value={notes}
          onChangeText={setNotes}
          multiline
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

        {existing ? (
          <View style={{gap: theme.spacing.sm}}>
            <Button
              label={
                existing.isArchived
                  ? t('products.form.action.restore')
                  : t('products.form.action.archive')
              }
              variant="secondary"
              onPress={() => void toggleArchived()}
            />
            <Text variant="caption" color="textSecondary">
              {isUsedInPantry
                ? t('products.form.archiveInsteadOfDelete')
                : t('products.form.archiveHint')}
            </Text>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function numberToInput(value: number | undefined): string {
  return value === undefined ? '' : formatDecimalInput(value);
}
