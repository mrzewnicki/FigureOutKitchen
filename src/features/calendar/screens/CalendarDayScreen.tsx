import React, {useMemo, useState} from 'react';
import {Pressable, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {MoreHorizontal} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {draftsForCopiedDay} from '@/domain/calendar/copyPlan';
import {sortMealSlots} from '@/domain/settings/mealSlots';
import {macroBalance} from '@/domain/nutrition/balance';
import {dayNutrition} from '@/domain/nutrition/mealNutrition';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {NutritionSummary} from '@/features/shared/components/NutritionSummary';
import {createLocalId} from '@/features/shared/id';
import {formatIsoDate} from '@/features/shared/format/date';
import {formatAmount} from '@/features/shared/format/quantity';
import {
  AppBar,
  Button,
  ConfirmDialog,
  Screen,
  Sheet,
  Text,
  useToast,
} from '@/ui/components';
import {minTouchSize, useTheme} from '@/ui/theme';

import {MealCard} from '../components/MealCard';
import {MealShortages} from '../components/MealShortages';
import {useMealEntrySummary} from '../hooks/useMealEntrySummary';
import {useMealForecast} from '../hooks/useMealForecast';
import {
  getDayClipboard,
  setDayClipboard,
} from '../model/dayClipboard';
import {slotHeading} from '../model/slotLabel';
import {usePlannedMealsStore} from '../store/usePlannedMealsStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function CalendarDayScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const toast = useToast();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.calendarDay>>();
  const {date} = route.params;
  const {mealSummary} = useMealEntrySummary();

  const meals = usePlannedMealsStore(state => state.meals);
  const create = usePlannedMealsStore(state => state.create);
  const mealSlots = useSettingsStore(state => state.settings.mealSlots);
  const balanceRules = useSettingsStore(state => state.settings.balanceRules);
  const recipeById = useRecipesStore(state => state.recipeById);
  const products = useProductsStore(state => state.products);
  const productById = useMemo(
    () => (id: string) => products.find(product => product.id === id),
    [products],
  );
  const {statusOf, result} = useMealForecast({from: date, to: date});
  const [busy, setBusy] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [confirmPaste, setConfirmPaste] = useState(false);
  const [clipboard, setClipboard] = useState(getDayClipboard);

  const dayMeals = useMemo(
    () =>
      meals
        .filter(meal => meal.date === date)
        .sort((left, right) => left.slotIndex - right.slotIndex),
    [date, meals],
  );

  const nutrition = useMemo(
    () => dayNutrition(dayMeals, recipeById, productById),
    [dayMeals, productById, recipeById],
  );
  const balance = useMemo(
    () => macroBalance(nutrition.facts, balanceRules),
    [balanceRules, nutrition.facts],
  );

  const dailyTarget = balanceRules.dailyKcalTarget;
  const kcal = balance.kcalForDisplay;

  const mealsBySlot = useMemo(() => {
    const map = new Map<number, typeof dayMeals>();
    for (const meal of dayMeals) {
      const bucket = map.get(meal.slotIndex) ?? [];
      bucket.push(meal);
      map.set(meal.slotIndex, bucket);
    }
    return map;
  }, [dayMeals]);

  const outOfPlan = dayMeals.filter(
    meal => !mealSlots.some(slot => slot.index === meal.slotIndex),
  );

  const missingCount = dayMeals.filter(
    meal => statusOf(meal.id) === 'missing',
  ).length;

  const copyDay = () => {
    setDayClipboard(date);
    setClipboard(date);
    setMoreOpen(false);
    toast.show({message: t('calendar.day.copiedDay'), tone: 'success'});
  };

  const pasteDay = async () => {
    if (!clipboard) {
      toast.show({
        message: t('calendar.day.error.emptyClipboard'),
        tone: 'warning',
      });
      return;
    }

    const drafts = draftsForCopiedDay(
      meals,
      clipboard,
      date,
      () => createLocalId('entry'),
    );
    if (drafts.length === 0) {
      toast.show({
        message: t('calendar.day.error.emptyClipboard'),
        tone: 'warning',
      });
      return;
    }

    setBusy(true);
    let failures = 0;
    for (const draft of drafts) {
      if (!(await create(draft))) {
        failures += 1;
      }
    }
    setBusy(false);
    setConfirmPaste(false);
    setMoreOpen(false);

    toast.show({
      message:
        failures === 0
          ? t('calendar.day.pastedDay')
          : t('calendar.day.error.paste'),
      tone: failures === 0 ? 'success' : 'danger',
    });
  };

  return (
    <Screen scrollable>
      <AppBar
        title={formatIsoDate(date)}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
        trailing={
          <Pressable
            onPress={() => setMoreOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('calendar.day.action.more')}
            style={{
              width: minTouchSize,
              height: minTouchSize,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <MoreHorizontal size={24} color={theme.colors.primary} />
          </Pressable>
        }
      />

      <View style={{gap: theme.spacing.lg}}>
        {clipboard ? (
          <Text variant="caption" color="info">
            {t('calendar.day.clipboardHint', {
              date: formatIsoDate(clipboard),
            })}
          </Text>
        ) : null}

        {sortMealSlots(mealSlots).map(slot => {
          const slotMeals = mealsBySlot.get(slot.index) ?? [];
          return (
            <View key={slot.index} style={{gap: theme.spacing.sm}}>
              <Text variant="subtitle">{slotHeading(slot, t)}</Text>

              {slotMeals.map(meal => (
                <MealCard
                  key={meal.id}
                  meal={meal}
                  slotName={slotHeading(slot, t)}
                  summary={mealSummary(meal)}
                  availability={statusOf(meal.id)}
                  onPress={() =>
                    navigation.navigate(Routes.calendarMealEdit, {
                      date,
                      slotIndex: meal.slotIndex,
                      mealId: meal.id,
                    })
                  }
                />
              ))}

              <Button
                label={t('calendar.day.action.addMeal')}
                variant="secondary"
                onPress={() =>
                  navigation.navigate(Routes.calendarMealEdit, {
                    date,
                    slotIndex: slot.index,
                  })
                }
              />
            </View>
          );
        })}

        {outOfPlan.length > 0 ? (
          <View style={{gap: theme.spacing.sm}}>
            <Text variant="subtitle">{t('calendar.slot.outOfPlanTitle')}</Text>
            <Text variant="caption" color="textSecondary">
              {t('calendar.slot.outOfPlanHint')}
            </Text>
            {outOfPlan.map(meal => (
              <MealCard
                key={meal.id}
                meal={meal}
                slotName={slotHeading(undefined, t, meal.slotIndex)}
                summary={mealSummary(meal)}
                availability={statusOf(meal.id)}
                onPress={() =>
                  navigation.navigate(Routes.calendarMealEdit, {
                    date,
                    slotIndex: meal.slotIndex,
                    mealId: meal.id,
                  })
                }
              />
            ))}
          </View>
        ) : null}

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">{t('calendar.day.nutritionTitle')}</Text>
          <NutritionSummary
            facts={nutrition.facts}
            balance={balance}
            coverage={{
              counted: nutrition.countedEntries,
              total: nutrition.totalEntries,
            }}
          />
          {dailyTarget !== undefined && kcal !== undefined ? (
            <Text
              variant="caption"
              color={kcal > dailyTarget ? 'warning' : 'textSecondary'}>
              {t('calendar.day.kcalTarget', {
                value: formatAmount(kcal),
                target: formatAmount(dailyTarget),
              })}
            </Text>
          ) : null}
          {missingCount > 0 ? (
            <Text variant="caption" color="danger">
              {t('calendar.day.missingMeals', {count: missingCount})}
            </Text>
          ) : null}
          <MealShortages
            result={result}
            onToShopping={() =>
              navigation.navigate(Routes.shoppingFromPlan, {
                from: date,
                to: date,
              })
            }
          />
        </View>
      </View>

      <Sheet
        visible={moreOpen}
        title={t('calendar.day.action.more')}
        onClose={() => setMoreOpen(false)}
        closeAccessibilityLabel={t('common.action.cancel')}>
        <View style={{gap: theme.spacing.sm, paddingHorizontal: theme.spacing.lg}}>
          <Button
            label={t('calendar.day.action.copyDay')}
            variant="secondary"
            onPress={copyDay}
          />
          <Button
            label={t('calendar.day.action.pasteDay')}
            variant="secondary"
            onPress={() => {
              if (!clipboard) {
                toast.show({
                  message: t('calendar.day.error.emptyClipboard'),
                  tone: 'warning',
                });
                return;
              }
              setConfirmPaste(true);
            }}
          />
          <Button
            label={t('calendar.day.action.toShopping')}
            onPress={() => {
              setMoreOpen(false);
              navigation.navigate(Routes.shoppingFromPlan, {
                from: date,
                to: date,
              });
            }}
          />
        </View>
      </Sheet>

      <ConfirmDialog
        visible={confirmPaste}
        title={t('calendar.day.confirmPaste.title')}
        message={t('calendar.day.confirmPaste.message', {
          source: clipboard ? formatIsoDate(clipboard) : '',
          target: formatIsoDate(date),
        })}
        confirmLabel={t('calendar.day.action.pasteDay')}
        cancelLabel={t('common.action.cancel')}
        loading={busy}
        onCancel={() => setConfirmPaste(false)}
        onConfirm={() => void pasteDay()}
      />
    </Screen>
  );
}
