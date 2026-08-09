import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {cloneMealDraft} from '@/domain/calendar/copyPlan';
import {mealProductDemand} from '@/domain/calendar/mealDemand';
import {isValidIsoDate} from '@/domain/date/isoDate';
import {parseDecimal} from '@/domain/text/parseNumber';
import {
  IsoDate,
  PlannedMealDraft,
  PlannedMealEntry,
  PlannedMealStatus,
  Unit,
} from '@/domain/types';
import {ProductPickerSheet} from '@/features/products/components/ProductPickerSheet';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {createLocalId} from '@/features/shared/id';
import {formatIsoDate} from '@/features/shared/format/date';
import {UNIT_LABEL_KEY} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Button,
  Chip,
  ConfirmDialog,
  DateStepper,
  QuantityInput,
  Screen,
  Sheet,
  Text,
  TextField,
  useToast,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {MealShortages} from '../components/MealShortages';
import {useMealEntrySummary} from '../hooks/useMealEntrySummary';
import {useMealForecast} from '../hooks/useMealForecast';
import {slotDisplayName, slotHeading} from '../model/slotLabel';
import {usePlannedMealsStore} from '../store/usePlannedMealsStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const STATUS_OPTIONS: readonly PlannedMealStatus[] = [
  'planned',
  'cooked',
  'skipped',
];

const STATUS_LABEL = {
  planned: 'calendar.status.planned',
  cooked: 'calendar.status.cooked',
  skipped: 'calendar.status.skipped',
} as const;

const UNITS: readonly Unit[] = ['g', 'kg', 'ml', 'l', 'piece', 'package'];

export function CalendarMealEditScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const toast = useToast();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.calendarMealEdit>>();
  const {date, slotIndex, mealId} = route.params;
  const {entryLabel} = useMealEntrySummary();

  const meals = usePlannedMealsStore(state => state.meals);
  const create = usePlannedMealsStore(state => state.create);
  const update = usePlannedMealsStore(state => state.update);
  const remove = usePlannedMealsStore(state => state.remove);
  const mealSlots = useSettingsStore(state => state.settings.mealSlots);
  const recipes = useRecipesStore(state => state.recipes);
  const recipeById = useRecipesStore(state => state.recipeById);
  const products = useProductsStore(state => state.products);
  const productById = useMemo(
    () => (id: string) => products.find(product => product.id === id),
    [products],
  );
  const consume = useInventoryStore(state => state.consume);
  const {result: forecastResult, statusOf} = useMealForecast({
    from: date,
    to: date,
  });

  const existing = mealId
    ? meals.find(meal => meal.id === mealId)
    : undefined;

  const [entries, setEntries] = useState<PlannedMealEntry[]>(
    () => existing?.entries.map(entry => ({...entry})) ?? [],
  );
  const [status, setStatus] = useState<PlannedMealStatus>(
    existing?.status ?? 'planned',
  );
  const [note, setNote] = useState(existing?.note ?? '');
  const [targetSlot, setTargetSlot] = useState(slotIndex);
  const [error, setError] = useState<string | undefined>();
  const [servingsError, setServingsError] = useState<string | undefined>();
  const [amountError, setAmountError] = useState<string | undefined>();
  const [moveDateError, setMoveDateError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [productPicker, setProductPicker] = useState(false);
  const [recipePicker, setRecipePicker] = useState(false);
  const [moveSheet, setMoveSheet] = useState(false);
  const [moveDate, setMoveDate] = useState(date);
  const [servingsInput, setServingsInput] = useState('1');
  const [amountInput, setAmountInput] = useState('1');
  const [unit, setUnit] = useState<Unit>('piece');
  const [pendingProductId, setPendingProductId] = useState<string | undefined>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmConsume, setConfirmConsume] = useState(false);

  const slot = mealSlots.find(candidate => candidate.index === targetSlot);
  const pendingProduct = pendingProductId
    ? products.find(product => product.id === pendingProductId)
    : undefined;

  const draft = useMemo<PlannedMealDraft>(
    () => ({
      date,
      slotIndex: targetSlot,
      entries,
      status,
      note: note.trim() || undefined,
    }),
    [date, entries, note, status, targetSlot],
  );

  const save = async () => {
    setBusy(true);
    setError(undefined);
    const done = existing
      ? await update(existing.id, draft)
      : Boolean(await create(draft));
    setBusy(false);
    if (!done) {
      setError(t('calendar.meal.error.save'));
      return;
    }
    toast.show({message: t('calendar.meal.saved'), tone: 'success'});
    navigation.goBack();
  };

  const deleteMeal = async () => {
    if (!existing) {
      navigation.goBack();
      return;
    }
    const dependents = meals.filter(meal =>
      meal.entries.some(entry => entry.fromLeftoverOfMealId === existing.id),
    );
    if (dependents.length > 0) {
      setConfirmDelete(false);
      setError(t('calendar.meal.error.hasLeftovers', {count: dependents.length}));
      return;
    }
    setBusy(true);
    const done = await remove(existing.id);
    setBusy(false);
    setConfirmDelete(false);
    if (!done) {
      setError(t('calendar.meal.error.save'));
      return;
    }
    navigation.goBack();
  };

  const applyMoveOrCopy = async (mode: 'move' | 'copy') => {
    if (!isValidIsoDate(moveDate)) {
      setMoveDateError(t('calendar.meal.error.date'));
      return;
    }
    setBusy(true);
    setMoveDateError(undefined);
    setError(undefined);

    if (mode === 'copy') {
      const copyDraft = existing
        ? cloneMealDraft(
            {
              ...existing,
              entries,
              status,
              note: note.trim() || undefined,
              slotIndex: targetSlot,
            },
            {date: moveDate as IsoDate, slotIndex: targetSlot},
            () => createLocalId('entry'),
          )
        : {
            ...draft,
            date: moveDate as IsoDate,
            entries: entries.map(entry => ({
              ...entry,
              id: createLocalId('entry'),
              fromLeftoverOfMealId: undefined,
            })),
          };
      const id = await create(copyDraft);
      setBusy(false);
      if (!id) {
        setError(t('calendar.meal.error.save'));
        return;
      }
      toast.show({message: t('calendar.meal.copied'), tone: 'success'});
      setMoveSheet(false);
      return;
    }

    if (!existing) {
      setBusy(false);
      setError(t('calendar.meal.error.saveFirst'));
      return;
    }

    const done = await update(existing.id, {
      ...draft,
      date: moveDate as IsoDate,
    });
    setBusy(false);
    if (!done) {
      setError(t('calendar.meal.error.save'));
      return;
    }
    toast.show({message: t('calendar.meal.moved'), tone: 'success'});
    setMoveSheet(false);
    navigation.replace(Routes.calendarMealEdit, {
      date: moveDate as IsoDate,
      slotIndex: targetSlot,
      mealId: existing.id,
    });
  };

  const consumeIngredients = async () => {
    const mealForDemand = {
      id: existing?.id ?? 'draft',
      date,
      slotIndex: targetSlot,
      entries,
      status,
      note: note.trim() || undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
      schemaVersion: 1,
    };
    const {demands} = mealProductDemand(mealForDemand, recipeById, productById);
    if (demands.length === 0) {
      toast.show({message: t('calendar.meal.consumeEmpty'), tone: 'warning'});
      setConfirmConsume(false);
      return;
    }

    setBusy(true);
    let failures = 0;
    for (const demand of demands) {
      const outcome = await consume({
        productId: demand.productId,
        quantity: demand.quantity,
        measurement: demand.product?.measurement,
        type: 'CONSUME',
        reason: {kind: 'recipe', refId: existing?.id},
      });
      if (outcome.kind === 'conversionError' || outcome.kind === 'saveError') {
        failures += 1;
      }
    }
    setBusy(false);
    setConfirmConsume(false);
    toast.show({
      message:
        failures === 0
          ? t('calendar.meal.consumeDone')
          : t('calendar.meal.consumePartial', {count: failures}),
      tone: failures === 0 ? 'success' : 'warning',
    });
  };

  const addRecipe = (recipeId: string) => {
    const servings = parseDecimal(servingsInput);
    if (servings === undefined || servings <= 0) {
      setServingsError(t('calendar.meal.error.servings'));
      return;
    }
    setEntries(current => [
      ...current,
      {
        id: createLocalId('entry'),
        type: 'recipe',
        refId: recipeId,
        servings,
      },
    ]);
    setRecipePicker(false);
    setServingsError(undefined);
  };

  const addProduct = () => {
    if (!pendingProductId) {
      return;
    }
    const amount = parseDecimal(amountInput);
    if (amount === undefined || amount <= 0) {
      setAmountError(t('calendar.meal.error.amount'));
      return;
    }
    setEntries(current => [
      ...current,
      {
        id: createLocalId('entry'),
        type: 'product',
        refId: pendingProductId,
        quantity: {amount, unit},
      },
    ]);
    setPendingProductId(undefined);
    setAmountInput('1');
    setAmountError(undefined);
  };

  const selectStatus = (next: PlannedMealStatus) => {
    const wasCooked = status === 'cooked';
    setStatus(next);
    if (next === 'cooked' && !wasCooked) {
      setConfirmConsume(true);
    }
  };

  return (
    <Screen scrollable>
      <AppBar
        title={slotHeading(slot, t, targetSlot)}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <Text variant="caption" color="textSecondary">
          {formatIsoDate(date)}
          {slot?.timeOfDay ? ` · ${slot.timeOfDay}` : ''}
        </Text>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">{t('calendar.meal.entriesTitle')}</Text>
          <Text variant="caption" color="textSecondary">
            {t('calendar.meal.entriesHint')}
          </Text>

          {entries.length === 0 ? (
            <Text variant="caption" color="textSecondary">
              {t('calendar.meal.emptyEntries')}
            </Text>
          ) : (
            entries.map(entry => (
              <View
                key={entry.id}
                style={{
                  gap: theme.spacing.xs,
                  padding: theme.spacing.md,
                  borderWidth: 1,
                  borderColor: theme.colors.outline,
                  borderRadius: theme.radius.md,
                }}>
                <Text variant="body">{entryLabel(entry)}</Text>
                {entry.fromLeftoverOfMealId ? (
                  <Text variant="caption" color="info">
                    {t('calendar.meal.leftoverBadge')}
                  </Text>
                ) : null}
                <Button
                  label={t('calendar.meal.action.removeEntry')}
                  variant="ghost"
                  onPress={() =>
                    setEntries(current =>
                      current.filter(candidate => candidate.id !== entry.id),
                    )
                  }
                />
              </View>
            ))
          )}

          {pendingProduct ? (
            <View style={{gap: theme.spacing.sm}}>
              <Text variant="body">
                {t('calendar.meal.selectedProduct', {name: pendingProduct.name})}
              </Text>
              <QuantityInput
                label={t('calendar.meal.amount')}
                amount={amountInput}
                onAmountChange={value => {
                  setAmountInput(value);
                  setAmountError(undefined);
                }}
                unit={unit}
                onUnitChange={setUnit}
                units={UNITS}
                unitLabel={candidate => t(UNIT_LABEL_KEY[candidate])}
                unitsLabel={t('calendar.meal.unitsLabel')}
                errorText={amountError}
              />
              <Button
                label={t('calendar.meal.action.confirmAdd')}
                onPress={addProduct}
              />
              <Button
                label={t('calendar.meal.action.cancelAdd')}
                variant="ghost"
                onPress={() => setPendingProductId(undefined)}
              />
            </View>
          ) : (
            <View style={{gap: theme.spacing.sm}}>
              <TextField
                label={t('calendar.meal.servings')}
                value={servingsInput}
                onChangeText={value => {
                  setServingsInput(value);
                  setServingsError(undefined);
                }}
                keyboardType="decimal-pad"
                errorText={servingsError}
              />
              <Button
                label={t('calendar.meal.action.addRecipe')}
                variant="secondary"
                onPress={() => setRecipePicker(true)}
              />
              <Button
                label={t('calendar.meal.action.addProduct')}
                variant="secondary"
                onPress={() => setProductPicker(true)}
              />
            </View>
          )}
        </View>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">{t('calendar.meal.detailsTitle')}</Text>
          <Text variant="caption" color="textSecondary">
            {t('calendar.meal.slotLabel')}
          </Text>
          <View
            style={{flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm}}>
            {mealSlots.map(candidate => (
              <Chip
                key={candidate.index}
                label={slotDisplayName(candidate, t)}
                selected={targetSlot === candidate.index}
                onPress={() => setTargetSlot(candidate.index)}
              />
            ))}
          </View>

          <Text variant="caption" color="textSecondary">
            {t('calendar.meal.statusLabel')}
          </Text>
          <View
            style={{flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm}}>
            {STATUS_OPTIONS.map(candidate => (
              <Chip
                key={candidate}
                label={t(STATUS_LABEL[candidate])}
                selected={status === candidate}
                onPress={() => selectStatus(candidate)}
              />
            ))}
          </View>

          <TextField
            label={t('calendar.meal.note')}
            value={note}
            onChangeText={setNote}
          />
        </View>

        {existing && statusOf(existing.id) === 'missing' ? (
          <MealShortages
            result={forecastResult}
            mealId={existing.id}
            onToShopping={() =>
              navigation.navigate(Routes.shoppingFromPlan, {
                from: date,
                to: date,
              })
            }
          />
        ) : null}

        {error ? (
          <Text variant="caption" color="danger">
            {error}
          </Text>
        ) : null}

        <Button
          label={t('common.action.save')}
          loading={busy}
          onPress={() => void save()}
        />

        <Button
          label={t('calendar.meal.action.moveCopy')}
          variant="secondary"
          onPress={() => {
            setMoveDate(date);
            setMoveSheet(true);
          }}
        />

        {existing ? (
          <Button
            label={t('calendar.meal.action.delete')}
            variant="ghost"
            disabled={busy}
            onPress={() => setConfirmDelete(true)}
          />
        ) : null}
      </View>

      <Sheet
        visible={recipePicker}
        title={t('calendar.meal.action.addRecipe')}
        onClose={() => setRecipePicker(false)}
        closeAccessibilityLabel={t('common.action.cancel')}>
        <View style={{paddingHorizontal: theme.spacing.lg, gap: theme.spacing.sm}}>
          {recipes.length === 0 ? (
            <Text variant="caption" color="textSecondary">
              {t('calendar.meal.noRecipes')}
            </Text>
          ) : (
            recipes.map(recipe => (
              <Button
                key={recipe.id}
                label={recipe.name}
                variant="ghost"
                onPress={() => addRecipe(recipe.id)}
              />
            ))
          )}
        </View>
      </Sheet>

      <ProductPickerSheet
        visible={productPicker}
        title={t('calendar.meal.action.addProduct')}
        onClose={() => setProductPicker(false)}
        onSelect={product => {
          setProductPicker(false);
          setPendingProductId(product.id);
          setUnit(product.defaultUnit);
        }}
      />

      <Sheet
        visible={moveSheet}
        title={t('calendar.meal.action.moveCopy')}
        onClose={() => setMoveSheet(false)}
        closeAccessibilityLabel={t('common.action.cancel')}>
        <View style={{paddingHorizontal: theme.spacing.lg, gap: theme.spacing.md}}>
          <DateStepper
            label={t('calendar.meal.moveDate')}
            value={moveDate}
            onChange={value => {
              setMoveDate(value);
              setMoveDateError(undefined);
            }}
            prevAccessibilityLabel={t('shopping.fromPlan.datePrev')}
            nextAccessibilityLabel={t('shopping.fromPlan.dateNext')}
            todayLabel={t('calendar.week.action.today')}
            helperText={t('calendar.meal.moveDateHelper')}
            errorText={moveDateError}
          />
          <Button
            label={t('calendar.meal.action.move')}
            loading={busy}
            onPress={() => void applyMoveOrCopy('move')}
          />
          <Button
            label={t('calendar.meal.action.copy')}
            variant="secondary"
            loading={busy}
            onPress={() => void applyMoveOrCopy('copy')}
          />
        </View>
      </Sheet>

      <ConfirmDialog
        visible={confirmDelete}
        title={t('calendar.meal.confirmDelete.title')}
        message={t('calendar.meal.confirmDelete.message')}
        confirmLabel={t('calendar.meal.action.delete')}
        cancelLabel={t('common.action.cancel')}
        tone="danger"
        loading={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void deleteMeal()}
      />

      <ConfirmDialog
        visible={confirmConsume}
        title={t('calendar.meal.confirmConsume.title')}
        message={t('calendar.meal.confirmConsume.message')}
        confirmLabel={t('calendar.meal.action.consume')}
        cancelLabel={t('calendar.meal.action.consumeSkip')}
        loading={busy}
        onCancel={() => setConfirmConsume(false)}
        onConfirm={() => void consumeIngredients()}
      />
    </Screen>
  );
}
