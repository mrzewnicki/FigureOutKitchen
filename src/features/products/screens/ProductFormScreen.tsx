import React, {useMemo, useRef, useState} from 'react';
import {View} from 'react-native';
import {useFocusEffect, useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Camera, ChevronRight, Save} from 'lucide-react-native';
import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {ComparableProductFields} from '@/domain/products/productFieldDiff';
import {findProductByBarcode} from '@/domain/products/findByBarcode';
import {canDeleteProduct} from '@/domain/products/canDeleteProduct';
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
import {usePlannedMealsStore} from '@/features/calendar/store/usePlannedMealsStore';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useBarcodeScanStore} from '@/features/scanner/store/useBarcodeScanStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {useShoppingStore} from '@/features/shopping/store/useShoppingStore';
import {
  CATEGORY_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {CATEGORY_ICON} from '@/features/shared/i18n/categoryIcons';
import {
  AppBar,
  Button,
  Chip,
  ChipRow,
  ConfirmDialog,
  OptionPickerSheet,
  Screen,
  SelectField,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {FormWizardSteps} from '../components/FormWizardSteps';
import {
  hasMeasurementFormData,
  hasMicroFormData,
  hasNutritionFormData,
} from '../model/formSectionStatus';
import {useIngredientScanStore} from '../store/useIngredientScanStore';
import {useProductsStore} from '../store/useProductsStore';
type Navigation = NativeStackNavigationProp<AppStackParamList>;

const WIZARD_STEPS = [
  'basics',
  'measurement',
  'nutrition',
  'micro',
  'extras',
] as const;
type WizardStep = (typeof WIZARD_STEPS)[number];

const WIZARD_STEP_LABEL_KEY = {
  basics: 'products.form.step.basics',
  measurement: 'products.form.step.measurement',
  nutrition: 'products.form.step.nutrition',
  micro: 'products.form.step.micro',
  extras: 'products.form.step.extras',
} as const satisfies Record<WizardStep, string>;

const OPTIONAL_STEPS = new Set<WizardStep>([
  'measurement',
  'nutrition',
  'micro',
]);

/** Pola liczbowe trzymamy jako tekst, żeby nie gubić przecinka podczas pisania. */
interface NumericFields {
  density: string;
  pieceGrams: string;
  packageAmount: string;
  kcal: string;
  protein: string;
  fat: string;
  saturatedFat: string;
  carbs: string;
  sugars: string;
  fiber: string;
  salt: string;
  sodium: string;
}

const EMPTY_NUMERIC: NumericFields = {
  density: '',
  pieceGrams: '',
  packageAmount: '',
  kcal: '',
  protein: '',
  fat: '',
  saturatedFat: '',
  carbs: '',
  sugars: '',
  fiber: '',
  salt: '',
  sodium: '',
};

/** Klucze `nutrition.micro` edytowalne w formularzu (zgodne z mapperem OFF). */
const MICRO_FORM_KEYS = [
  'calcium',
  'iron',
  'magnesium',
  'potassium',
  'zinc',
  'vitamin-c',
  'vitamin-d',
  'vitamin-b12',
] as const;

type MicroFormKey = (typeof MICRO_FORM_KEYS)[number];
type MicroFields = Record<MicroFormKey, string>;

const EMPTY_MICRO: MicroFields = {
  calcium: '',
  iron: '',
  magnesium: '',
  potassium: '',
  zinc: '',
  'vitamin-c': '',
  'vitamin-d': '',
  'vitamin-b12': '',
};

function numericFromDraft(draft: {
  measurement: ProductMeasurement;
  nutrition?: NutritionFacts;
}): NumericFields {
  return {
    density: numberToInput(draft.measurement.density),
    pieceGrams: numberToInput(draft.measurement.piece?.grams),
    packageAmount: numberToInput(draft.measurement.package?.amount),
    kcal: numberToInput(draft.nutrition?.kcal),
    protein: numberToInput(draft.nutrition?.protein),
    fat: numberToInput(draft.nutrition?.fat),
    saturatedFat: numberToInput(draft.nutrition?.saturatedFat),
    carbs: numberToInput(draft.nutrition?.carbs),
    sugars: numberToInput(draft.nutrition?.sugars),
    fiber: numberToInput(draft.nutrition?.fiber),
    salt: numberToInput(draft.nutrition?.salt),
    sodium: numberToInput(draft.nutrition?.sodium),
  };
}

function microFromDraft(nutrition?: NutritionFacts): MicroFields {
  const micro = nutrition?.micro ?? {};
  const fields = {...EMPTY_MICRO};
  for (const key of MICRO_FORM_KEYS) {
    fields[key] = numberToInput(micro[key]);
  }
  return fields;
}

export function ProductFormScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.productForm>>();
  const productId = route.params?.productId;
  const barcodeParam = route.params?.barcode;

  const products = useProductsStore(state => state.products);
  const createProduct = useProductsStore(state => state.create);
  const updateProduct = useProductsStore(state => state.update);
  const setArchived = useProductsStore(state => state.setArchived);
  const removeProduct = useProductsStore(state => state.remove);
  const inventoryItems = useInventoryStore(state => state.items);
  const recipes = useRecipesStore(state => state.recipes);
  const shoppingLists = useShoppingStore(state => state.lists);
  const plannedMeals = usePlannedMealsStore(state => state.meals);
  const lastLookup = useBarcodeScanStore(state => state.lastLookup);
  const clearLookup = useBarcodeScanStore(state => state.clearLookup);
  const prepareScan = useIngredientScanStore(state => state.prepareScan);
  const consumePendingPatch = useIngredientScanStore(
    state => state.consumePendingPatch,
  );
  const existing = useMemo(
    () => products.find(candidate => candidate.id === productId),
    [products, productId],
  );

  const scanDraft =
    !existing &&
    barcodeParam &&
    lastLookup?.barcode === barcodeParam &&
    lastLookup.draft
      ? lastLookup.draft
      : undefined;

  const seed = existing ?? scanDraft;

  const [stepIndex, setStepIndex] = useState(0);
  const [name, setName] = useState(seed?.name ?? '');
  const [brand, setBrand] = useState(seed?.brand ?? '');
  const [aliases, setAliases] = useState(seed?.aliases.join(', ') ?? '');
  const [category, setCategory] = useState<ProductCategory>(
    seed?.category ?? 'other',
  );
  const [defaultUnit, setDefaultUnit] = useState<Unit>(
    seed?.defaultUnit ?? 'g',
  );
  const [packageUnit, setPackageUnit] = useState<Unit>(
    seed?.measurement.package?.unit ?? 'g',
  );
  const [nutritionBasis, setNutritionBasis] = useState<NutritionBasis>(
    seed?.nutritionBasis ?? 'per_100g',
  );
  const [allergens, setAllergens] = useState(
    seed?.allergens?.join(', ') ?? '',
  );
  const [ingredientsText, setIngredientsText] = useState(
    seed?.ingredientsText ?? '',
  );
  const [notes, setNotes] = useState(seed?.notes ?? '');
  const [barcodes, setBarcodes] = useState(() => {
    const fromSeed = seed && 'barcodes' in seed ? seed.barcodes : [];
    if (barcodeParam && !fromSeed.includes(barcodeParam)) {
      return [...fromSeed, barcodeParam];
    }
    return [...fromSeed];
  });
  const [numeric, setNumeric] = useState<NumericFields>(() =>
    seed ? numericFromDraft(seed) : EMPTY_NUMERIC,
  );
  const [microFields, setMicroFields] = useState<MicroFields>(() =>
    microFromDraft(seed?.nutrition),
  );
  const [extraMicro] = useState<Record<string, number>>(() => {
    const micro = seed?.nutrition?.micro ?? {};
    const extras: Record<string, number> = {};
    for (const [key, value] of Object.entries(micro)) {
      if (
        !MICRO_FORM_KEYS.includes(key as MicroFormKey) &&
        typeof value === 'number'
      ) {
        extras[key] = value;
      }
    }
    return extras;
  });

  const [nameError, setNameError] = useState<string | undefined>();
  const [densityError, setDensityError] = useState<string | undefined>();
  const [numericErrorField, setNumericErrorField] = useState<
    keyof NumericFields | undefined
  >();
  const [microErrorKey, setMicroErrorKey] = useState<MicroFormKey | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const saveLock = useRef(false);

  const currentStep = WIZARD_STEPS[stepIndex] ?? 'basics';
  const CategoryIcon = CATEGORY_ICON[category];

  useFocusEffect(
    React.useCallback(() => {
      const patch = consumePendingPatch();
      if (!patch) {
        return;
      }
      applyComparablePatch(patch, {
        setName,
        setBrand,
        setAllergens,
        setIngredientsText,
        setNutritionBasis,
        setPackageUnit,
        setBarcodes,
        setNumeric,
        setMicroFields,
      });
    }, [consumePendingPatch]),
  );
  const measurementFilled = hasMeasurementFormData(numeric);
  const nutritionFilled = hasNutritionFormData(numeric);
  const microFilled =
    hasMicroFormData(microFields) || Object.keys(extraMicro).length > 0;

  const stepFilled: Record<WizardStep, boolean> = {
    basics: name.trim().length > 0,
    measurement: measurementFilled,
    nutrition: nutritionFilled,
    micro: microFilled,
    extras: true,
  };

  const clearFieldErrors = () => {
    setNameError(undefined);
    setDensityError(undefined);
    setNumericErrorField(undefined);
    setMicroErrorKey(undefined);
  };

  const numericFieldError = (field: keyof NumericFields): string | undefined => {
    if (field === 'density') {
      return densityError;
    }
    return numericErrorField === field
      ? t('products.form.error.number')
      : undefined;
  };

  const isUsedElsewhere = useMemo(() => {
    if (!productId) {
      return false;
    }
    return !canDeleteProduct({
      productId,
      inventoryItems,
      recipes,
      shoppingLists,
      plannedMeals,
    });
  }, [inventoryItems, plannedMeals, productId, recipes, shoppingLists]);

  const setField = (field: keyof NumericFields, value: string) =>
    setNumeric(current => ({...current, [field]: value}));

  const setMicroField = (field: MicroFormKey, value: string) =>
    setMicroFields(current => ({...current, [field]: value}));

  const buildComparableFromForm = (): ComparableProductFields => {
    const nutrition: NutritionFacts = {};
    const assignNumber = (
      key: keyof NutritionFacts,
      raw: string,
    ) => {
      if (raw.trim().length === 0) {
        return;
      }
      const parsed = parseDecimal(raw);
      if (parsed !== undefined && parsed >= 0 && key !== 'micro') {
        nutrition[key] = parsed;
      }
    };
    assignNumber('kcal', numeric.kcal);
    assignNumber('protein', numeric.protein);
    assignNumber('fat', numeric.fat);
    assignNumber('saturatedFat', numeric.saturatedFat);
    assignNumber('carbs', numeric.carbs);
    assignNumber('sugars', numeric.sugars);
    assignNumber('fiber', numeric.fiber);
    assignNumber('salt', numeric.salt);
    assignNumber('sodium', numeric.sodium);

    const micro: Record<string, number> = {...extraMicro};
    for (const key of MICRO_FORM_KEYS) {
      const raw = microFields[key];
      if (raw.trim().length === 0) {
        continue;
      }
      const parsed = parseDecimal(raw);
      if (parsed !== undefined && parsed >= 0) {
        micro[key] = parsed;
      }
    }
    if (Object.keys(micro).length > 0) {
      nutrition.micro = micro;
    }

    const hasNutrition =
      Object.entries(nutrition).some(
        ([key, value]) => key !== 'micro' && value !== undefined,
      ) || nutrition.micro !== undefined;

    const packageAmountRaw = numeric.packageAmount.trim();
    const packageAmount =
      packageAmountRaw.length > 0
        ? parseDecimal(packageAmountRaw)
        : undefined;

    return {
      name: name.trim() || undefined,
      brand: brand.trim() || undefined,
      ingredientsText: ingredientsText.trim() || undefined,
      allergens: allergens
        .split(',')
        .map(item => item.trim())
        .filter(Boolean),
      barcodes: barcodes.length > 0 ? barcodes : undefined,
      nutritionBasis,
      nutrition: hasNutrition ? nutrition : undefined,
      packageAmount:
        packageAmount !== undefined && packageAmount > 0
          ? packageAmount
          : undefined,
      packageUnit:
        packageAmount !== undefined && packageAmount > 0
          ? packageUnit
          : undefined,
    };
  };

  const onScanIngredientLabel = () => {
    prepareScan(buildComparableFromForm());
    navigation.navigate(Routes.productIngredientScan);
  };
  type BuildResult =
    | {ok: true; draft: ProductDraft}
    | {
        ok: false;
        nameError?: string;
        densityError?: string;
        numericErrorField?: keyof NumericFields;
        microErrorKey?: MicroFormKey;
        message?: string;
        preferStep?: WizardStep;
      };

  const buildDraft = (): BuildResult => {
    if (name.trim().length === 0) {
      return {
        ok: false,
        nameError: t('products.form.error.name'),
        preferStep: 'basics',
      };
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
        const preferStep: WizardStep =
          field === 'density' ||
          field === 'pieceGrams' ||
          field === 'packageAmount'
            ? 'measurement'
            : 'nutrition';
        return {
          ok: false,
          numericErrorField: field,
          densityError:
            field === 'density' ? t('products.form.error.number') : undefined,
          message: field === 'density' ? undefined : t('products.form.error.number'),
          preferStep,
        };
      }
      numbers[field] = parsed;
    }

    if (numbers.density !== undefined && numbers.density <= 0) {
      return {
        ok: false,
        densityError: t('products.form.error.density'),
        preferStep: 'measurement',
      };
    }

    const micro: Record<string, number> = {...extraMicro};
    for (const key of MICRO_FORM_KEYS) {
      const raw = microFields[key];
      if (raw.trim().length === 0) {
        continue;
      }
      const parsed = parseDecimal(raw);
      if (parsed === undefined || parsed < 0) {
        return {
          ok: false,
          microErrorKey: key,
          message: t('products.form.error.number'),
          preferStep: 'micro',
        };
      }
      micro[key] = parsed;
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
      saturatedFat: numbers.saturatedFat,
      carbs: numbers.carbs,
      sugars: numbers.sugars,
      fiber: numbers.fiber,
      salt: numbers.salt,
      sodium: numbers.sodium,
      micro: Object.keys(micro).length > 0 ? micro : undefined,
    };
    const hasNutrition =
      Object.entries(nutrition).some(
        ([key, value]) => key !== 'micro' && value !== undefined,
      ) || nutrition.micro !== undefined;

    return {
      ok: true,
      draft: {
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
        barcodes: Array.from(
          new Set([
            ...barcodes,
            ...(barcodeParam ? [barcodeParam] : []),
          ]),
        ),
        source: existing?.source ?? scanDraft?.source ?? {provider: 'user'},
        tags: existing?.tags ?? scanDraft?.tags ?? [],
        allergens: allergens
          .split(',')
          .map(item => item.trim())
          .filter(Boolean),
        ingredientsText:
          ingredientsText.trim().length > 0
            ? ingredientsText.trim()
            : undefined,
        notes: notes.trim().length > 0 ? notes.trim() : undefined,
        isArchived: existing?.isArchived ?? false,
      },
    };
  };

  const save = async () => {
    if (saveLock.current) {
      return;
    }
    clearFieldErrors();
    setFormError(undefined);

    const result = buildDraft();
    if (!result.ok) {
      setNameError(result.nameError);
      setDensityError(result.densityError);
      setNumericErrorField(result.numericErrorField);
      setMicroErrorKey(result.microErrorKey);
      if (result.preferStep) {
        const index = WIZARD_STEPS.indexOf(result.preferStep);
        if (index >= 0) {
          setStepIndex(index);
        }
      }
      return;
    }

    saveLock.current = true;
    setIsSaving(true);

    let saved = false;
    if (existing) {
      saved = await updateProduct(existing.id, result.draft);
    } else {
      const duplicate = result.draft.barcodes
        .map(code => findProductByBarcode(products, code))
        .find(Boolean);
      if (duplicate) {
        saved = await updateProduct(duplicate.id, result.draft);
      } else {
        saved = (await createProduct(result.draft)) !== undefined;
      }
    }

    setIsSaving(false);
    saveLock.current = false;

    if (!saved) {
      setFormError(t('products.form.error.save'));
      return;
    }

    // Ze skanu kodu: wróć od razu do skanera (seryjnie), nie do wyniku tego samego EAN.
    const openedFromBarcodeScan = Boolean(barcodeParam) && !existing;
    const canOpenScanner = navigation
      .getState()
      .routeNames.includes(Routes.pantryScanner);
    if (openedFromBarcodeScan && canOpenScanner) {
      clearLookup();
      navigation.navigate(Routes.pantryScanner);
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
      setFormError(t('products.form.error.save'));
      return;
    }
    navigation.goBack();
  };

  const onDeletePress = () => {
    if (!existing) {
      return;
    }
    if (isUsedElsewhere) {
      setFormError(t('products.form.error.deleteBlocked'));
      return;
    }
    setConfirmDelete(true);
  };

  const confirmPermanentDelete = async () => {
    if (!existing) {
      return;
    }
    setIsDeleting(true);
    const result = await removeProduct(existing.id);
    setIsDeleting(false);

    if (result === 'blocked') {
      setConfirmDelete(false);
      setFormError(t('products.form.error.deleteBlocked'));
      return;
    }
    if (result === 'error') {
      setFormError(t('products.form.error.delete'));
      return;
    }

    setConfirmDelete(false);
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
        <View style={{gap: theme.spacing.sm}}>
          <Button
            label={t('products.form.ocr.scanAction')}
            variant="secondary"
            onPress={onScanIngredientLabel}
            icon={Camera}
          />
          <FormWizardSteps
            steps={WIZARD_STEPS.map((candidate, index) => {
              const optional = OPTIONAL_STEPS.has(candidate);
              const filled = stepFilled[candidate];
              const status =
                index === stepIndex
                  ? 'active'
                  : optional && filled
                    ? 'filled'
                    : 'empty';
              return {
                key: candidate,
                label: t(WIZARD_STEP_LABEL_KEY[candidate]),
                number: index + 1,
                status,
                optional,
              };
            })}
            onSelect={setStepIndex}
          />
        </View>
        {currentStep === 'basics' ? (
          <View style={{gap: theme.spacing.lg}}>
            <TextField
              label={t('products.form.name.label')}
              placeholder={t('products.form.name.placeholder')}
              value={name}
              onChangeText={setName}
              errorText={nameError}
            />

            <TextField
              label={t('products.form.brand.label')}
              value={brand}
              onChangeText={setBrand}
            />

            <TextField
              label={t('products.form.barcodes.label')}
              helperText={t('products.form.barcodes.helper')}
              value={barcodes.join(', ')}
              onChangeText={value =>
                setBarcodes(
                  value
                    .split(',')
                    .map(item => item.trim())
                    .filter(Boolean),
                )
              }
              keyboardType="number-pad"
              autoCorrect={false}
            />

            <TextField
              label={t('products.form.aliases.label')}
              helperText={t('products.form.aliases.helper')}
              value={aliases}
              onChangeText={setAliases}
            />

            <SelectField
              label={t('products.form.category.label')}
              value={t(CATEGORY_LABEL_KEY[category])}
              placeholder={t('common.field.select')}
              leading={
                <CategoryIcon size={20} color={theme.colors.primary} />
              }
              onPress={() => setCategoryPickerOpen(true)}
            />

            <View style={{gap: theme.spacing.sm}}>
              <Text variant="caption" color="textSecondary">
                {t('products.form.defaultUnit.label')}
              </Text>
              <ChipRow>
                {ALL_UNITS.map(candidate => (
                  <Chip
                    key={candidate}
                    label={t(UNIT_LABEL_KEY[candidate])}
                    selected={defaultUnit === candidate}
                    onPress={() => setDefaultUnit(candidate)}
                  />
                ))}
              </ChipRow>
            </View>
          </View>
        ) : null}

        {currentStep === 'measurement' ? (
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
              errorText={numericFieldError('density')}
            />

            <TextField
              label={t('products.form.measurement.pieceGrams')}
              helperText={t('products.form.measurement.pieceHelper')}
              value={numeric.pieceGrams}
              onChangeText={value => setField('pieceGrams', value)}
              keyboardType="decimal-pad"
              errorText={numericFieldError('pieceGrams')}
            />

            <TextField
              label={t('products.form.measurement.packageAmount')}
              helperText={t('products.form.measurement.packageHelper')}
              value={numeric.packageAmount}
              onChangeText={value => setField('packageAmount', value)}
              keyboardType="decimal-pad"
              errorText={numericFieldError('packageAmount')}
            />

            <ChipRow>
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
            </ChipRow>
          </View>
        ) : null}

        {currentStep === 'nutrition' ? (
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
              errorText={numericFieldError('kcal')}
            />
            <TextField
              label={t('products.form.nutrition.protein')}
              value={numeric.protein}
              onChangeText={value => setField('protein', value)}
              keyboardType="decimal-pad"
              errorText={numericFieldError('protein')}
            />
            <TextField
              label={t('products.form.nutrition.fat')}
              value={numeric.fat}
              onChangeText={value => setField('fat', value)}
              keyboardType="decimal-pad"
              errorText={numericFieldError('fat')}
            />
            <TextField
              label={t('products.form.nutrition.saturatedFat')}
              value={numeric.saturatedFat}
              onChangeText={value => setField('saturatedFat', value)}
              keyboardType="decimal-pad"
              errorText={numericFieldError('saturatedFat')}
            />
            <TextField
              label={t('products.form.nutrition.carbs')}
              value={numeric.carbs}
              onChangeText={value => setField('carbs', value)}
              keyboardType="decimal-pad"
              errorText={numericFieldError('carbs')}
            />
            <TextField
              label={t('products.form.nutrition.sugars')}
              value={numeric.sugars}
              onChangeText={value => setField('sugars', value)}
              keyboardType="decimal-pad"
              errorText={numericFieldError('sugars')}
            />
            <TextField
              label={t('products.form.nutrition.fiber')}
              value={numeric.fiber}
              onChangeText={value => setField('fiber', value)}
              keyboardType="decimal-pad"
              errorText={numericFieldError('fiber')}
            />
            <TextField
              label={t('products.form.nutrition.salt')}
              value={numeric.salt}
              onChangeText={value => setField('salt', value)}
              keyboardType="decimal-pad"
              errorText={numericFieldError('salt')}
            />
            <TextField
              label={t('products.form.nutrition.sodium')}
              value={numeric.sodium}
              onChangeText={value => setField('sodium', value)}
              keyboardType="decimal-pad"
              errorText={numericFieldError('sodium')}
            />
          </View>
        ) : null}

        {currentStep === 'micro' ? (
          <View style={{gap: theme.spacing.md}}>
            <Text variant="subtitle">{t('products.form.micro.title')}</Text>
            <Text variant="caption" color="textSecondary">
              {t('products.form.micro.description')}
            </Text>
            {MICRO_FORM_KEYS.map(key => (
              <TextField
                key={key}
                label={t(`products.form.micro.${key}`)}
                value={microFields[key]}
                onChangeText={value => setMicroField(key, value)}
                keyboardType="decimal-pad"
                errorText={
                  microErrorKey === key
                    ? t('products.form.error.number')
                    : undefined
                }
              />
            ))}
          </View>
        ) : null}

        {currentStep === 'extras' ? (
          <View style={{gap: theme.spacing.lg}}>
            <TextField
              label={t('products.form.allergens.label')}
              helperText={t('products.form.allergens.helper')}
              value={allergens}
              onChangeText={setAllergens}
            />

            <TextField
              label={t('products.form.ingredients.label')}
              helperText={t('products.form.ingredients.helper')}
              value={ingredientsText}
              onChangeText={setIngredientsText}
              multiline
            />

            <TextField
              label={t('products.form.notes.label')}
              value={notes}
              onChangeText={setNotes}
              multiline
            />
          </View>
        ) : null}

        {formError ? (
          <Text variant="caption" color="danger">
            {formError}
          </Text>
        ) : null}

        <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
          {stepIndex > 0 ? (
            <Button
              label={t('products.form.action.previous')}
              variant="secondary"
              fullWidth={false}
              onPress={() => setStepIndex(stepIndex - 1)}
            />
          ) : null}
          {stepIndex < WIZARD_STEPS.length - 1 ? (
            <Button
              label={t('products.form.action.next')}
              fullWidth={false}
              icon={ChevronRight}
              onPress={() => setStepIndex(stepIndex + 1)}
            />
          ) : null}
        </View>

        <Button
          label={t('common.action.save')}
          icon={Save}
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
              {isUsedElsewhere
                ? t('products.form.archiveInsteadOfDelete')
                : t('products.form.archiveHint')}
            </Text>

            <Button
              label={t('products.form.action.delete')}
              variant="danger"
              onPress={onDeletePress}
            />
            <Text variant="caption" color="textSecondary">
              {t('products.form.deleteHint')}
            </Text>
          </View>
        ) : null}
      </View>

      <ConfirmDialog
        visible={confirmDelete}
        tone="danger"
        title={t('products.form.delete.title')}
        message={t('products.form.delete.message', {name: existing?.name ?? ''})}
        confirmLabel={t('products.form.delete.confirm')}
        cancelLabel={t('common.action.cancel')}
        loading={isDeleting}
        onConfirm={() => {
          void confirmPermanentDelete();
        }}
        onCancel={() => setConfirmDelete(false)}
      />

      <OptionPickerSheet
        visible={categoryPickerOpen}
        title={t('products.form.category.label')}
        selectedValue={category}
        options={PRODUCT_CATEGORIES.map(candidate => {
          const CategoryIcon = CATEGORY_ICON[candidate];
          return {
            value: candidate,
            label: t(CATEGORY_LABEL_KEY[candidate]),
            leading: (
              <CategoryIcon size={22} color={theme.colors.primary} />
            ),
          };
        })}
        onSelect={value => setCategory(value as ProductCategory)}
        onClose={() => setCategoryPickerOpen(false)}
      />
    </Screen>
  );
}

function numberToInput(value: number | undefined): string {
  return value === undefined ? '' : formatDecimalInput(value);
}

function applyComparablePatch(
  patch: Partial<ComparableProductFields>,
  setters: {
    setName: (value: string) => void;
    setBrand: (value: string) => void;
    setAllergens: (value: string) => void;
    setIngredientsText: (value: string) => void;
    setNutritionBasis: (value: NutritionBasis) => void;
    setPackageUnit: (value: Unit) => void;
    setBarcodes: React.Dispatch<React.SetStateAction<string[]>>;
    setNumeric: React.Dispatch<React.SetStateAction<NumericFields>>;
    setMicroFields: React.Dispatch<React.SetStateAction<MicroFields>>;
  },
): void {
  if (patch.name !== undefined) {
    setters.setName(patch.name);
  }
  if (patch.brand !== undefined) {
    setters.setBrand(patch.brand);
  }
  if (patch.ingredientsText !== undefined) {
    setters.setIngredientsText(patch.ingredientsText);
  }
  if (patch.allergens !== undefined) {
    setters.setAllergens(patch.allergens.join(', '));
  }
  if (patch.barcodes !== undefined && patch.barcodes.length > 0) {
    setters.setBarcodes(current =>
      Array.from(new Set([...current, ...patch.barcodes!])),
    );
  }
  if (patch.nutritionBasis !== undefined) {
    setters.setNutritionBasis(patch.nutritionBasis);
  }
  if (patch.packageUnit !== undefined) {
    setters.setPackageUnit(patch.packageUnit);
  }

  setters.setNumeric(current => {
    const next = {...current};
    if (patch.packageAmount !== undefined) {
      next.packageAmount = numberToInput(patch.packageAmount);
    }
    const nutrition = patch.nutrition;
    if (nutrition) {
      if (nutrition.kcal !== undefined) {
        next.kcal = numberToInput(nutrition.kcal);
      }
      if (nutrition.protein !== undefined) {
        next.protein = numberToInput(nutrition.protein);
      }
      if (nutrition.fat !== undefined) {
        next.fat = numberToInput(nutrition.fat);
      }
      if (nutrition.saturatedFat !== undefined) {
        next.saturatedFat = numberToInput(nutrition.saturatedFat);
      }
      if (nutrition.carbs !== undefined) {
        next.carbs = numberToInput(nutrition.carbs);
      }
      if (nutrition.sugars !== undefined) {
        next.sugars = numberToInput(nutrition.sugars);
      }
      if (nutrition.fiber !== undefined) {
        next.fiber = numberToInput(nutrition.fiber);
      }
      if (nutrition.salt !== undefined) {
        next.salt = numberToInput(nutrition.salt);
      }
      if (nutrition.sodium !== undefined) {
        next.sodium = numberToInput(nutrition.sodium);
      }
    }
    return next;
  });

  if (patch.nutrition?.micro) {
    setters.setMicroFields(current => {
      const next = {...current};
      for (const key of MICRO_FORM_KEYS) {
        const value = patch.nutrition?.micro?.[key];
        if (typeof value === 'number') {
          next[key] = numberToInput(value);
        }
      }
      return next;
    });
  }
}
