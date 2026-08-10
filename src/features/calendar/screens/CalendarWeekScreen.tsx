import React, {useCallback, useMemo, useRef, useState} from 'react';
import {Pressable, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {ChevronLeft, ChevronRight, MoreHorizontal} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {draftsForShiftedRange} from '@/domain/calendar/copyPlan';
import {shiftWeek, startOfWeekMonday, weekDates} from '@/domain/calendar/week';
import {toIsoDate} from '@/domain/date/isoDate';
import {IsoDate} from '@/domain/types';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {createLocalId} from '@/features/shared/id';
import {formatIsoDateShort} from '@/features/shared/format/date';
import {
  AppBar,
  Button,
  ConfirmDialog,
  EmptyState,
  Screen,
  Sheet,
  Text,
  useToast,
} from '@/ui/components';
import {minTouchSize, useTheme} from '@/ui/theme';

import {DraggableMealCard} from '../components/DraggableMealCard';
import {useMealEntrySummary} from '../hooks/useMealEntrySummary';
import {useMealForecast} from '../hooks/useMealForecast';
import {slotHeading} from '../model/slotLabel';
import {usePlannedMealsStore} from '../store/usePlannedMealsStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const WEEKDAY_LABEL_KEY = [
  'calendar.weekday.mon',
  'calendar.weekday.tue',
  'calendar.weekday.wed',
  'calendar.weekday.thu',
  'calendar.weekday.fri',
  'calendar.weekday.sat',
  'calendar.weekday.sun',
] as const;

interface DayLayout {
  y: number;
  height: number;
}

export function CalendarWeekScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const toast = useToast();
  const {mealSummary} = useMealEntrySummary();

  const [weekStart, setWeekStart] = useState(() => startOfWeekMonday());
  const dates = useMemo(() => weekDates(weekStart), [weekStart]);
  const today = toIsoDate(new Date());

  const meals = usePlannedMealsStore(state => state.meals);
  const create = usePlannedMealsStore(state => state.create);
  const update = usePlannedMealsStore(state => state.update);
  const mealSlots = useSettingsStore(state => state.settings.mealSlots);
  const {statusOf} = useMealForecast({
    from: dates[0] ?? weekStart,
    to: dates[6] ?? weekStart,
  });

  const dayLayouts = useRef(new Map<IsoDate, DayLayout>());
  const dayRefs = useRef(new Map<IsoDate, View | null>());
  const [dropDate, setDropDate] = useState<IsoDate | undefined>();
  const [actionsOpen, setActionsOpen] = useState(false);
  const [confirmRepeat, setConfirmRepeat] = useState(false);
  const [busy, setBusy] = useState(false);

  const mealsByDate = useMemo(() => {
    const map = new Map<IsoDate, typeof meals>();
    for (const meal of meals) {
      const bucket = map.get(meal.date);
      if (bucket) {
        bucket.push(meal);
      } else {
        map.set(meal.date, [meal]);
      }
    }
    for (const bucket of map.values()) {
      bucket.sort((left, right) => left.slotIndex - right.slotIndex);
    }
    return map;
  }, [meals]);

  const weekMealCount = useMemo(
    () => dates.reduce((sum, date) => sum + (mealsByDate.get(date)?.length ?? 0), 0),
    [dates, mealsByDate],
  );

  const previousWeekDraftCount = useMemo(() => {
    const previous = new Set(weekDates(shiftWeek(weekStart, -1)));
    return meals.filter(meal => previous.has(meal.date)).length;
  }, [meals, weekStart]);

  const resolveDropDate = useCallback(
    (absoluteY: number): IsoDate | undefined => {
      for (const date of dates) {
        const layout = dayLayouts.current.get(date);
        if (!layout) {
          continue;
        }
        if (absoluteY >= layout.y && absoluteY <= layout.y + layout.height) {
          return date;
        }
      }
      return undefined;
    },
    [dates],
  );

  const measureDay = (date: IsoDate) => {
    dayRefs.current.get(date)?.measureInWindow((_x, y, _w, height) => {
      dayLayouts.current.set(date, {y, height});
    });
  };

  const onDragEnd = async (mealId: string, absoluteY: number) => {
    const targetDate = resolveDropDate(absoluteY);
    setDropDate(undefined);
    const meal = meals.find(candidate => candidate.id === mealId);
    if (!meal || !targetDate || targetDate === meal.date) {
      return;
    }

    const done = await update(meal.id, {
      date: targetDate,
      slotIndex: meal.slotIndex,
      entries: meal.entries,
      status: meal.status,
      note: meal.note,
    });
    if (done) {
      toast.show({message: t('calendar.meal.dragMoved'), tone: 'success'});
    }
  };

  const openToday = () => {
    const firstSlot = mealSlots[0]?.index ?? 0;
    navigation.navigate(Routes.calendarMealEdit, {
      date: today,
      slotIndex: firstSlot,
    });
  };

  const repeatLastWeek = async () => {
    const previous = weekDates(shiftWeek(weekStart, -1));
    const drafts = draftsForShiftedRange(
      meals,
      previous,
      7,
      () => createLocalId('entry'),
    );
    if (drafts.length === 0) {
      toast.show({
        message: t('calendar.week.error.emptySource'),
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
    setConfirmRepeat(false);
    setActionsOpen(false);

    toast.show({
      message:
        failures === 0
          ? t('calendar.week.copiedWeek')
          : t('calendar.week.error.copyWeek'),
      tone: failures === 0 ? 'success' : 'danger',
    });
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('calendar.week.title')}
        trailing={
          <Pressable
            onPress={() => setActionsOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('calendar.week.action.more')}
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

      <View style={{gap: theme.spacing.lg, paddingBottom: theme.spacing.xxxl}}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
          }}>
          <Pressable
            onPress={() => setWeekStart(current => shiftWeek(current, -1))}
            accessibilityRole="button"
            accessibilityLabel={t('calendar.week.action.prev')}
            style={{
              width: minTouchSize,
              height: minTouchSize,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <ChevronLeft size={24} color={theme.colors.textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => setWeekStart(startOfWeekMonday())}
            accessibilityRole="button"
            accessibilityLabel={t('calendar.week.action.today')}
            style={{flex: 1, alignItems: 'center'}}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {t('calendar.week.range', {
                from: formatIsoDateShort(dates[0] ?? weekStart),
                to: formatIsoDateShort(dates[6] ?? weekStart),
              })}
            </Text>
            <Text variant="caption" color="textSecondary">
              {t('calendar.week.action.today')}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setWeekStart(current => shiftWeek(current, 1))}
            accessibilityRole="button"
            accessibilityLabel={t('calendar.week.action.next')}
            style={{
              width: minTouchSize,
              height: minTouchSize,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <ChevronRight size={24} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {weekMealCount === 0 ? (
          <EmptyState
            title={t('calendar.week.empty.title')}
            description={t('calendar.week.empty.description')}
            actionLabel={t('calendar.week.empty.action')}
            onAction={openToday}
          />
        ) : (
          <Text variant="caption" color="textSecondary">
            {t('calendar.week.dragHint')}
          </Text>
        )}

        {dates.map((date, index) => {
              const dayMeals = mealsByDate.get(date) ?? [];
              const isToday = date === today;
              const isDropTarget = dropDate === date;
              const defaultSlot = mealSlots[0]?.index ?? 0;

              return (
                <View
                  key={date}
                  ref={node => {
                    dayRefs.current.set(date, node);
                  }}
                  onLayout={() => measureDay(date)}
                  style={{
                    gap: theme.spacing.sm,
                    padding: theme.spacing.sm,
                    borderRadius: theme.radius.md,
                    borderWidth: isDropTarget ? 2 : 1,
                    borderColor: isDropTarget
                      ? theme.colors.primary
                      : theme.colors.outline,
                    backgroundColor: isDropTarget
                      ? theme.colors.surfaceVariant
                      : theme.colors.surface,
                  }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: theme.spacing.sm,
                    }}>
                    <Pressable
                      onPress={() =>
                        navigation.navigate(Routes.calendarDay, {date})
                      }
                      accessibilityRole="button"
                      accessibilityLabel={t('calendar.week.action.openDay')}
                      style={{flex: 1, minHeight: minTouchSize, justifyContent: 'center'}}>
                      <Text
                        variant="bodyStrong"
                        color={isToday ? 'primary' : 'textPrimary'}>
                        {t(WEEKDAY_LABEL_KEY[index] ?? 'calendar.weekday.mon')}
                        {', '}
                        {formatIsoDateShort(date)}
                        {isToday ? ` · ${t('calendar.week.todayMarker')}` : ''}
                      </Text>
                    </Pressable>
                    <Button
                      label={t('calendar.week.action.addMeal')}
                      variant="ghost"
                      fullWidth={false}
                      onPress={() =>
                        navigation.navigate(Routes.calendarMealEdit, {
                          date,
                          slotIndex: defaultSlot,
                        })
                      }
                    />
                  </View>

                  {isDropTarget ? (
                    <Text variant="caption" color="primary">
                      {t('calendar.week.dropHint')}
                    </Text>
                  ) : null}

                  {dayMeals.length === 0 ? (
                    <Text variant="caption" color="textSecondary">
                      {t('calendar.week.noMeals')}
                    </Text>
                  ) : (
                    dayMeals.map(meal => {
                      const slot = mealSlots.find(
                        candidate => candidate.index === meal.slotIndex,
                      );
                      return (
                        <DraggableMealCard
                          key={meal.id}
                          meal={meal}
                          slotName={slotHeading(slot, t, meal.slotIndex)}
                          summary={mealSummary(meal)}
                          availability={statusOf(meal.id)}
                          enabled
                          onPress={() =>
                            navigation.navigate(Routes.calendarMealEdit, {
                              date: meal.date,
                              slotIndex: meal.slotIndex,
                              mealId: meal.id,
                            })
                          }
                          onDragStart={() => undefined}
                          onDragMove={absoluteY =>
                            setDropDate(resolveDropDate(absoluteY))
                          }
                          onDragEnd={(mealId, absoluteY) =>
                            void onDragEnd(mealId, absoluteY)
                          }
                        />
                      );
                    })
                  )}
                </View>
              );
            })}
      </View>

      <Sheet
        visible={actionsOpen}
        title={t('calendar.week.actionsTitle')}
        onClose={() => setActionsOpen(false)}
        closeAccessibilityLabel={t('common.action.cancel')}>
        <View style={{gap: theme.spacing.sm, paddingHorizontal: theme.spacing.lg}}>
          <Button
            label={t('calendar.week.action.toShopping')}
            onPress={() => {
              setActionsOpen(false);
              navigation.navigate(Routes.shoppingFromPlan, {
                from: dates[0],
                to: dates[6],
              });
            }}
          />
          <Button
            label={t('calendar.week.action.repeatLastWeek')}
            variant="secondary"
            onPress={() => {
              if (previousWeekDraftCount === 0) {
                toast.show({
                  message: t('calendar.week.error.emptySource'),
                  tone: 'warning',
                });
                return;
              }
              setConfirmRepeat(true);
            }}
          />
        </View>
      </Sheet>

      <ConfirmDialog
        visible={confirmRepeat}
        title={t('calendar.week.confirmRepeat.title')}
        message={t('calendar.week.confirmRepeat.message', {
          count: previousWeekDraftCount,
        })}
        confirmLabel={t('calendar.week.action.repeatLastWeek')}
        cancelLabel={t('common.action.cancel')}
        loading={busy}
        onCancel={() => setConfirmRepeat(false)}
        onConfirm={() => void repeatLastWeek()}
      />
    </Screen>
  );
}
