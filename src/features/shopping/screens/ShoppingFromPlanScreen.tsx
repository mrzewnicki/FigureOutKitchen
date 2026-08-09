import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {startOfWeekMonday, weekDates} from '@/domain/calendar/week';
import {isValidIsoDate, toIsoDate} from '@/domain/date/isoDate';
import {alwaysReadyRequirements} from '@/domain/forecast/alwaysReady';
import {forecast} from '@/domain/forecast/forecast';
import {stockByProduct} from '@/domain/inventory/stock';
import {
  generateShoppingItemsFromPlan,
  mergeRegeneratedItems,
} from '@/domain/shopping/generateFromPlan';
import {IsoDate} from '@/domain/types';
import {useMealForecast} from '@/features/calendar/hooks/useMealForecast';
import {slotDisplayName} from '@/features/calendar/model/slotLabel';
import {usePlannedMealsStore} from '@/features/calendar/store/usePlannedMealsStore';
import {baseUnitOf} from '@/features/pantry/hooks/usePantryStock';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {createLocalId} from '@/features/shared/id';
import {formatIsoDate} from '@/features/shared/format/date';
import {formatQuantity} from '@/features/shared/format/quantity';
import {UNIT_LABEL_KEY} from '@/features/shared/i18n/labels';
import {useShoppingStore} from '@/features/shopping/store/useShoppingStore';
import {
  AppBar,
  Button,
  ConfirmDialog,
  DateStepper,
  ListItem,
  Screen,
  Text,
  useToast,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function ShoppingFromPlanScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const toast = useToast();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.shoppingFromPlan>>();

  const week = weekDates(startOfWeekMonday());
  const [from, setFrom] = useState(
    route.params?.from ?? week[0] ?? toIsoDate(new Date()),
  );
  const [to, setTo] = useState(
    route.params?.to ?? week[6] ?? toIsoDate(new Date()),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [confirmRegen, setConfirmRegen] = useState(false);

  const meals = usePlannedMealsStore(state => state.meals);
  const mealSlots = useSettingsStore(state => state.settings.mealSlots);
  const grouping = useSettingsStore(state => state.settings.shoppingGrouping);
  const items = useInventoryStore(state => state.items);
  const products = useProductsStore(state => state.products);
  const recipes = useRecipesStore(state => state.recipes);
  const createList = useShoppingStore(state => state.create);
  const setItems = useShoppingStore(state => state.setItems);
  const updateList = useShoppingStore(state => state.update);
  const lists = useShoppingStore(state => state.lists);
  const existingList = route.params?.listId
    ? lists.find(list => list.id === route.params?.listId)
    : undefined;

  const rangeValid =
    isValidIsoDate(from) && isValidIsoDate(to) && from <= to;

  const {result: forecastPreview} = useMealForecast({
    from: (rangeValid ? from : week[0]) as IsoDate,
    to: (rangeValid ? to : week[6]) as IsoDate,
  });

  const covered = [...forecastPreview.perMeal.values()].filter(
    status => status === 'covered',
  ).length;
  const missing = [...forecastPreview.perMeal.values()].filter(
    status => status === 'missing',
  ).length;

  const generated = useMemo(() => {
    if (!rangeValid) {
      return [];
    }

    const recipesById = new Map(recipes.map(recipe => [recipe.id, recipe]));
    const productsById = new Map(products.map(product => [product.id, product]));
    const stock = stockByProduct(items, productId => {
      const product = productsById.get(productId);
      if (!product) {
        return undefined;
      }
      return {
        measurement: product.measurement,
        baseUnit: baseUnitOf(product.defaultUnit),
      };
    });

    const forecastResult = forecast({
      range: {from: from as IsoDate, to: to as IsoDate},
      today: toIsoDate(new Date()),
      plannedMeals: meals,
      stock,
      context: {
        recipeById: id => recipesById.get(id),
        productById: id => productsById.get(id),
      },
    });

    const alwaysReady = alwaysReadyRequirements({
      recipes,
      balancesAfterForecast: forecastResult.finalBalances,
      context: {
        recipeById: id => recipesById.get(id),
        productById: id => productsById.get(id),
      },
    });

    return generateShoppingItemsFromPlan({
      forecast: forecastResult,
      alwaysReady,
      plannedMeals: meals,
      productById: id => productsById.get(id),
      mealLabel: mealId => {
        const meal = meals.find(candidate => candidate.id === mealId);
        if (!meal) {
          return mealId;
        }
        const slot = mealSlots.find(
          candidate => candidate.index === meal.slotIndex,
        );
        return `${formatIsoDate(meal.date)} · ${slotDisplayName(slot, t, meal.slotIndex)}`;
      },
      nextId: () => createLocalId('shop'),
    });
  }, [from, items, mealSlots, meals, products, rangeValid, recipes, t, to]);

  const regeneratePreview = useMemo(() => {
    if (!existingList) {
      return undefined;
    }
    return mergeRegeneratedItems(existingList.items, generated).preview;
  }, [existingList, generated]);

  const persistCreate = async () => {
    setBusy(true);
    setError(undefined);
    const id = await createList({
      name: t('shopping.fromPlan.defaultName', {
        from: formatIsoDate(from as IsoDate),
        to: formatIsoDate(to as IsoDate),
      }),
      status: 'draft',
      range: {from: from as IsoDate, to: to as IsoDate},
      grouping,
      items: generated,
      generatedAt: new Date(),
    });
    setBusy(false);

    if (!id) {
      setError(t('shopping.fromPlan.error.save'));
      return;
    }

    toast.show({message: t('shopping.fromPlan.created'), tone: 'success'});
    navigation.navigate(Routes.shoppingListDetail, {listId: id});
  };

  const persistRegenerate = async () => {
    if (!existingList) {
      return;
    }
    const merged = mergeRegeneratedItems(existingList.items, generated);
    setBusy(true);
    setError(undefined);
    const savedItems = await setItems(existingList.id, merged.items);
    const savedMeta = await updateList(existingList.id, {
      name: existingList.name,
      status: existingList.status === 'done' ? 'draft' : existingList.status,
      range: {from: from as IsoDate, to: to as IsoDate},
      grouping: existingList.grouping,
      items: merged.items,
      generatedAt: new Date(),
    });
    setBusy(false);
    setConfirmRegen(false);
    if (!savedItems || !savedMeta) {
      setError(t('shopping.fromPlan.error.save'));
      return;
    }
    toast.show({
      message: t('shopping.fromPlan.regenerated'),
      tone: 'success',
    });
    navigation.navigate(Routes.shoppingListDetail, {listId: existingList.id});
  };

  const onPrimary = () => {
    if (!rangeValid) {
      return;
    }
    if (existingList) {
      setConfirmRegen(true);
      return;
    }
    void persistCreate();
  };

  const previewItems = generated.slice(0, 12);

  return (
    <Screen scrollable>
      <AppBar
        title={
          existingList
            ? t('shopping.fromPlan.regenerateTitle')
            : t('shopping.fromPlan.title')
        }
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <Text variant="caption" color="textSecondary">
          {t('shopping.fromPlan.description')}
        </Text>

        <DateStepper
          label={t('shopping.fromPlan.from')}
          value={from}
          onChange={setFrom}
          prevAccessibilityLabel={t('shopping.fromPlan.datePrev')}
          nextAccessibilityLabel={t('shopping.fromPlan.dateNext')}
        />
        <DateStepper
          label={t('shopping.fromPlan.to')}
          value={to}
          onChange={setTo}
          prevAccessibilityLabel={t('shopping.fromPlan.datePrev')}
          nextAccessibilityLabel={t('shopping.fromPlan.dateNext')}
          errorText={
            !rangeValid ? t('shopping.fromPlan.error.range') : undefined
          }
        />
        <Button
          label={t('shopping.fromPlan.action.thisWeek')}
          variant="secondary"
          onPress={() => {
            const dates = weekDates(startOfWeekMonday());
            setFrom(dates[0] ?? toIsoDate(new Date()));
            setTo(dates[6] ?? toIsoDate(new Date()));
          }}
        />

        <View style={{gap: theme.spacing.xs}}>
          <Text variant="subtitle">{t('shopping.fromPlan.summaryTitle')}</Text>
          <Text variant="body">
            {t('shopping.fromPlan.summary', {
              covered,
              missing,
              items: generated.length,
            })}
          </Text>
        </View>

        <View style={{gap: theme.spacing.xs}}>
          <Text variant="subtitle">{t('shopping.fromPlan.previewTitle')}</Text>
          {previewItems.length === 0 ? (
            <Text variant="caption" color="textSecondary">
              {t('shopping.fromPlan.previewEmpty')}
            </Text>
          ) : (
            previewItems.map(item => {
              const title =
                item.freeText ??
                products.find(product => product.id === item.productId)?.name ??
                t('shopping.fromPlan.unknownItem');
              const source = item.sources[0];
              const subtitle = source
                ? source.kind === 'always_ready'
                  ? t('shopping.source.always_ready', {
                      name: source.label ?? title,
                    })
                  : t('shopping.source.meal', {name: source.label ?? title})
                : undefined;
              return (
                <ListItem
                  key={item.id}
                  title={title}
                  subtitle={subtitle}
                  trailingText={formatQuantity(
                    item.quantity,
                    t(UNIT_LABEL_KEY[item.quantity.unit]),
                  )}
                />
              );
            })
          )}
          {generated.length > 12 ? (
            <Text variant="caption" color="textSecondary">
              {t('shopping.fromPlan.moreItems', {count: generated.length - 12})}
            </Text>
          ) : null}
        </View>

        {error ? (
          <Text variant="caption" color="danger">
            {error}
          </Text>
        ) : null}

        <Button
          label={
            existingList
              ? t('shopping.fromPlan.action.regenerate')
              : t('shopping.fromPlan.action.create')
          }
          loading={busy && !confirmRegen}
          onPress={onPrimary}
        />
      </View>

      <ConfirmDialog
        visible={confirmRegen}
        title={t('shopping.fromPlan.confirmRegenerate.title')}
        message={t('shopping.fromPlan.confirmRegenerate.message', {
          added: regeneratePreview?.added.length ?? 0,
          removed: regeneratePreview?.removed.length ?? 0,
          manual: regeneratePreview?.keptManual.length ?? 0,
        })}
        confirmLabel={t('shopping.fromPlan.action.regenerate')}
        cancelLabel={t('common.action.cancel')}
        loading={busy}
        onCancel={() => setConfirmRegen(false)}
        onConfirm={() => void persistRegenerate()}
      />
    </Screen>
  );
}
