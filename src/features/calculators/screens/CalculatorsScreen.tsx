import React, {useMemo, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {isoDateToLocalDate} from '@/domain/date/isoDate';
import {macroBalance} from '@/domain/nutrition/balance';
import {ageInYears, bmi, bmr, tdee} from '@/domain/nutrition/bodyMetrics';
import {sumFacts} from '@/domain/nutrition/facts';
import {productNutrition} from '@/domain/nutrition/productNutrition';
import {recipeNutrition} from '@/domain/nutrition/recipeNutrition';
import {expandRecipe} from '@/domain/recipes/expand';
import {parseDecimal} from '@/domain/text/parseNumber';
import {Id, NutritionFacts, Product, Quantity, Unit} from '@/domain/types';
import {ALL_UNITS} from '@/domain/units/constants';
import type {ConversionErrorCode} from '@/domain/units/convert';
import {fromCanonical, toCanonical} from '@/domain/units/convert';
import {ProductPickerSheet} from '@/features/products/components/ProductPickerSheet';
import {useRecipeContext} from '@/features/recipes/hooks/useRecipeContext';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {NutritionSummary} from '@/features/shared/components/NutritionSummary';
import {formatAmount, formatQuantity} from '@/features/shared/format/quantity';
import {createLocalId} from '@/features/shared/id';
import {
  CONVERSION_ERROR_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Button,
  Card,
  Chip,
  Screen,
  Text,
  TextField,
  useToast,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const TABS = ['product', 'recipe', 'meal', 'units', 'needs'] as const;
type Tab = (typeof TABS)[number];

const TAB_LABEL_KEY = {
  product: 'calculators.tab.product',
  recipe: 'calculators.tab.recipe',
  meal: 'calculators.tab.meal',
  units: 'calculators.tab.units',
  needs: 'calculators.tab.needs',
} as const satisfies Record<Tab, string>;

interface MealComponent {
  id: Id;
  product: Product;
  amount: string;
  unit: Unit;
}

/** Puste, gdy ilość jest jeszcze niepoprawna — nie pokazujemy wtedy nic. */
interface UnitsConversionView {
  quantity?: Quantity;
  error?: ConversionErrorCode;
}

export function CalculatorsScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.calculators>>();
  const toast = useToast();

  const context = useRecipeContext();
  const settings = useSettingsStore(state => state.settings);
  const saveSettings = useSettingsStore(state => state.save);

  const [tab, setTab] = useState<Tab>(
    route.params?.recipeId ? 'recipe' : 'product',
  );

  const [product, setProduct] = useState<Product | undefined>();
  const [productAmount, setProductAmount] = useState('100');
  const [productUnit, setProductUnit] = useState<Unit>('g');

  const [recipeId, setRecipeId] = useState<Id | undefined>(
    route.params?.recipeId,
  );
  const [recipeServings, setRecipeServings] = useState('');
  const [includeOptional, setIncludeOptional] = useState(false);

  const [mealComponents, setMealComponents] = useState<MealComponent[]>([]);

  const [unitsAmount, setUnitsAmount] = useState('1');
  const [unitsFrom, setUnitsFrom] = useState<Unit>('piece');
  const [unitsTo, setUnitsTo] = useState<Unit>('g');

  const [picker, setPicker] = useState<'product' | 'meal' | 'units' | undefined>();
  const [unitsProduct, setUnitsProduct] = useState<Product | undefined>();

  const productFacts = useMemo<NutritionFacts | undefined>(() => {
    if (!product) {
      return undefined;
    }
    const amount = parseDecimal(productAmount);
    if (amount === undefined || amount <= 0) {
      return undefined;
    }
    return productNutrition(product, {amount, unit: productUnit});
  }, [product, productAmount, productUnit]);

  const recipe = recipeId ? context.recipeById(recipeId) : undefined;

  const recipeResult = useMemo(() => {
    if (!recipe) {
      return undefined;
    }
    const expanded = expandRecipe(recipe, context.recipeById);
    if (!expanded.ok) {
      return undefined;
    }
    const parsed = parseDecimal(recipeServings);
    return recipeNutrition(recipe, expanded.value.ingredients, context.productById, {
      servings: parsed !== undefined && parsed > 0 ? parsed : undefined,
      includeOptional,
    });
  }, [context, includeOptional, recipe, recipeServings]);

  const mealFacts = useMemo<NutritionFacts>(() => {
    const parts: NutritionFacts[] = [];
    for (const component of mealComponents) {
      const amount = parseDecimal(component.amount);
      if (amount === undefined || amount <= 0) {
        continue;
      }
      const facts = productNutrition(component.product, {
        amount,
        unit: component.unit,
      });
      if (facts) {
        parts.push(facts);
      }
    }
    return sumFacts(parts);
  }, [mealComponents]);

  const unitsResult = useMemo<UnitsConversionView>(() => {
    const amount = parseDecimal(unitsAmount);
    if (amount === undefined || amount < 0) {
      return {};
    }
    const canonical = toCanonical(
      {amount, unit: unitsFrom},
      unitsProduct?.measurement,
    );
    if (!canonical.ok) {
      return {error: canonical.error};
    }
    const converted = fromCanonical(
      canonical.value,
      unitsTo,
      unitsProduct?.measurement,
    );
    return converted.ok
      ? {quantity: converted.value}
      : {error: converted.error};
  }, [unitsAmount, unitsFrom, unitsProduct, unitsTo]);

  const metrics = useMemo(() => {
    const birthDate = settings.birthDate
      ? isoDateToLocalDate(settings.birthDate)
      : undefined;

    if (
      settings.sex === undefined ||
      settings.weightKg === undefined ||
      settings.heightCm === undefined ||
      settings.activityLevel === undefined ||
      birthDate === undefined
    ) {
      return undefined;
    }

    const bmrValue = bmr({
      sex: settings.sex,
      weightKg: settings.weightKg,
      heightCm: settings.heightCm,
      ageYears: ageInYears(birthDate, new Date()),
    });

    return {
      bmi: bmi(settings.weightKg, settings.heightCm),
      bmr: bmrValue,
      tdee: tdee(bmrValue, settings.activityLevel),
    };
  }, [settings]);

  const applyTdeeAsTarget = async () => {
    if (metrics?.tdee === undefined) {
      return;
    }
    const done = await saveSettings({
      sex: settings.sex,
      birthDate: settings.birthDate,
      weightKg: settings.weightKg,
      heightCm: settings.heightCm,
      activityLevel: settings.activityLevel,
      balanceRules: {
        ...settings.balanceRules,
        dailyKcalTarget: Math.round(metrics.tdee),
      },
      mealSlots: settings.mealSlots,
      shoppingGrouping: settings.shoppingGrouping,
      voiceAssistantEnabled: settings.voiceAssistantEnabled,
      ttsEnabled: settings.ttsEnabled,
      ttsRate: settings.ttsRate,
      cookingContinuousListen: settings.cookingContinuousListen,
    });

    toast.show({
      message: done ? t('settings.home.saved') : t('settings.home.saveError'),
      tone: done ? 'success' : 'danger',
    });
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('calculators.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{gap: theme.spacing.sm}}>
          {TABS.map(candidate => (
            <Chip
              key={candidate}
              label={t(TAB_LABEL_KEY[candidate])}
              selected={tab === candidate}
              onPress={() => setTab(candidate)}
            />
          ))}
        </ScrollView>

        {tab === 'product' ? (
          <View style={{gap: theme.spacing.md}}>
            <Text variant="caption" color="textSecondary">
              {t('calculators.product.selected')}
            </Text>
            <Text variant="subtitle">
              {product?.name ?? t('calculators.product.select')}
            </Text>

            <Button
              label={t('calculators.product.select')}
              variant="secondary"
              onPress={() => setPicker('product')}
            />

            <TextField
              label={t('pantry.addItem.quantity.label')}
              value={productAmount}
              onChangeText={setProductAmount}
              keyboardType="decimal-pad"
            />

            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: theme.spacing.sm,
              }}>
              {ALL_UNITS.map(unit => (
                <Chip
                  key={unit}
                  label={t(UNIT_LABEL_KEY[unit])}
                  selected={productUnit === unit}
                  onPress={() => setProductUnit(unit)}
                />
              ))}
            </View>

            {product && !productFacts ? (
              <Text variant="caption" color="info">
                {t('calculators.product.noData')}
              </Text>
            ) : null}

            {productFacts ? (
              <NutritionSummary
                facts={productFacts}
                balance={macroBalance(productFacts, settings.balanceRules)}
              />
            ) : null}
          </View>
        ) : null}

        {tab === 'recipe' ? (
          <View style={{gap: theme.spacing.md}}>
            {context.recipes.length === 0 ? (
              <Text variant="caption" color="textSecondary">
                {t('calculators.recipe.none')}
              </Text>
            ) : (
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: theme.spacing.sm,
                }}>
                {context.recipes.map(candidate => (
                  <Chip
                    key={candidate.id}
                    label={candidate.name}
                    selected={recipeId === candidate.id}
                    onPress={() => setRecipeId(candidate.id)}
                  />
                ))}
              </View>
            )}

            {recipe ? (
              <>
                <TextField
                  label={t('calculators.recipe.servings')}
                  value={
                    recipeServings.length > 0
                      ? recipeServings
                      : String(recipe.defaultServings)
                  }
                  onChangeText={setRecipeServings}
                  keyboardType="number-pad"
                />

                <Chip
                  label={t('calculators.recipe.includeOptional')}
                  selected={includeOptional}
                  onPress={() => setIncludeOptional(!includeOptional)}
                />
              </>
            ) : null}

            {recipeResult ? (
              <>
                <NutritionSummary
                  title={t('calculators.recipe.perServing')}
                  facts={recipeResult.perServing}
                  balance={macroBalance(
                    recipeResult.perServing,
                    settings.balanceRules,
                  )}
                  coverage={{
                    counted: recipeResult.countedIngredients,
                    total: recipeResult.totalIngredients,
                  }}
                />

                <NutritionSummary
                  title={t('calculators.recipe.perRecipe')}
                  facts={recipeResult.perRecipe}
                  balance={macroBalance(
                    recipeResult.perRecipe,
                    settings.balanceRules,
                  )}
                />
              </>
            ) : null}
          </View>
        ) : null}

        {tab === 'meal' ? (
          <View style={{gap: theme.spacing.md}}>
            <Text variant="caption" color="textSecondary">
              {t('calculators.meal.description')}
            </Text>

            {mealComponents.length === 0 ? (
              <Text variant="caption" color="textSecondary">
                {t('calculators.meal.empty')}
              </Text>
            ) : null}

            {mealComponents.map(component => (
              <Card key={component.id}>
                <View style={{gap: theme.spacing.sm}}>
                  <Text variant="bodyStrong">{component.product.name}</Text>

                  <TextField
                    label={t('pantry.addItem.quantity.label')}
                    value={component.amount}
                    onChangeText={amount =>
                      setMealComponents(current =>
                        current.map(candidate =>
                          candidate.id === component.id
                            ? {...candidate, amount}
                            : candidate,
                        ),
                      )
                    }
                    keyboardType="decimal-pad"
                  />

                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: theme.spacing.sm,
                    }}>
                    {ALL_UNITS.map(unit => (
                      <Chip
                        key={unit}
                        label={t(UNIT_LABEL_KEY[unit])}
                        selected={component.unit === unit}
                        onPress={() =>
                          setMealComponents(current =>
                            current.map(candidate =>
                              candidate.id === component.id
                                ? {...candidate, unit}
                                : candidate,
                            ),
                          )
                        }
                      />
                    ))}
                  </View>

                  <Button
                    label={t('recipes.form.action.remove')}
                    variant="ghost"
                    fullWidth={false}
                    onPress={() =>
                      setMealComponents(current =>
                        current.filter(
                          candidate => candidate.id !== component.id,
                        ),
                      )
                    }
                  />
                </View>
              </Card>
            ))}

            <Button
              label={t('calculators.meal.addComponent')}
              variant="secondary"
              onPress={() => setPicker('meal')}
            />

            {mealComponents.length > 0 ? (
              <NutritionSummary
                title={t('calculators.meal.total')}
                facts={mealFacts}
                balance={macroBalance(mealFacts, settings.balanceRules)}
              />
            ) : null}
          </View>
        ) : null}

        {tab === 'units' ? (
          <View style={{gap: theme.spacing.md}}>
            <Text variant="caption" color="textSecondary">
              {t('calculators.units.description')}
            </Text>

            <Text variant="subtitle">
              {unitsProduct?.name ?? t('calculators.product.select')}
            </Text>
            <Button
              label={t('calculators.product.select')}
              variant="secondary"
              onPress={() => setPicker('units')}
            />

            <TextField
              label={t('pantry.addItem.quantity.label')}
              value={unitsAmount}
              onChangeText={setUnitsAmount}
              keyboardType="decimal-pad"
            />

            <Text variant="caption" color="textSecondary">
              {t('calculators.units.from')}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: theme.spacing.sm,
              }}>
              {ALL_UNITS.map(unit => (
                <Chip
                  key={unit}
                  label={t(UNIT_LABEL_KEY[unit])}
                  selected={unitsFrom === unit}
                  onPress={() => setUnitsFrom(unit)}
                />
              ))}
            </View>

            <Text variant="caption" color="textSecondary">
              {t('calculators.units.to')}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: theme.spacing.sm,
              }}>
              {ALL_UNITS.map(unit => (
                <Chip
                  key={unit}
                  label={t(UNIT_LABEL_KEY[unit])}
                  selected={unitsTo === unit}
                  onPress={() => setUnitsTo(unit)}
                />
              ))}
            </View>

            {unitsResult.quantity ? (
              <Text variant="bodyStrong">
                {t('calculators.units.result', {
                  value: formatQuantity(
                    unitsResult.quantity,
                    t(UNIT_LABEL_KEY[unitsResult.quantity.unit]),
                  ),
                })}
              </Text>
            ) : null}

            {unitsResult.error ? (
              <Text variant="caption" color="warning">
                {t(CONVERSION_ERROR_LABEL_KEY[unitsResult.error])}
              </Text>
            ) : null}
          </View>
        ) : null}

        {tab === 'needs' ? (
          <View style={{gap: theme.spacing.md}}>
            {metrics === undefined ? (
              <>
                <Text variant="body" color="textSecondary">
                  {t('calculators.needs.missing')}
                </Text>
                <Button
                  label={t('calculators.needs.openSettings')}
                  variant="secondary"
                  onPress={() => navigation.navigate(Routes.settings)}
                />
              </>
            ) : (
              <>
                {metrics.bmi !== undefined ? (
                  <Text variant="body">
                    {t('calculators.needs.bmi', {
                      value: formatAmount(metrics.bmi, 1),
                    })}
                  </Text>
                ) : null}
                {metrics.bmr !== undefined ? (
                  <Text variant="body">
                    {t('calculators.needs.bmr', {
                      value: formatAmount(metrics.bmr, 0),
                    })}
                  </Text>
                ) : null}
                {metrics.tdee !== undefined ? (
                  <>
                    <Text variant="title">
                      {t('calculators.needs.tdee', {
                        value: formatAmount(metrics.tdee, 0),
                      })}
                    </Text>
                    <Button
                      label={t('calculators.needs.useAsTarget')}
                      variant="secondary"
                      onPress={() => void applyTdeeAsTarget()}
                    />
                  </>
                ) : null}
              </>
            )}

            <Text variant="caption" color="textSecondary">
              {t('calculators.needs.disclaimer')}
            </Text>
          </View>
        ) : null}

        <Text variant="caption" color="textSecondary">
          {t('nutrition.disclaimer')}
        </Text>
      </View>

      <ProductPickerSheet
        visible={picker !== undefined}
        title={t('products.picker.title')}
        onClose={() => setPicker(undefined)}
        onSelect={selected => {
          if (picker === 'product') {
            setProduct(selected);
            setProductUnit(
              selected.defaultUnit === 'package' ? 'g' : selected.defaultUnit,
            );
          } else if (picker === 'units') {
            setUnitsProduct(selected);
          } else if (picker === 'meal') {
            setMealComponents(current => [
              ...current,
              {
                id: createLocalId('meal'),
                product: selected,
                amount: '100',
                unit:
                  selected.defaultUnit === 'package'
                    ? 'g'
                    : selected.defaultUnit,
              },
            ]);
          }
        }}
      />
    </Screen>
  );
}
