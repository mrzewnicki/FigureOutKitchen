import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {View} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {
  activateKeepAwake,
  deactivateKeepAwake,
} from '@sayem314/react-native-keep-awake';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {expandRecipe, scaleFactor} from '@/domain/recipes/expand';
import {scaleQuantity} from '@/domain/units/convert';
import {useEquipmentStore} from '@/features/equipment/store/useEquipmentStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {formatQuantity} from '@/features/shared/format/quantity';
import {
  NOTE_KIND_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Badge,
  Button,
  CenteredActions,
  Screen,
  Text,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {
  cancelCookingTimerNotification,
  scheduleCookingTimerNotification,
} from '../services/cookingTimerNotifications';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';

import {useCookingSessionStore} from '../store/useCookingSessionStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function CookingSessionScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const session = useCookingSessionStore(state => state.session);
  const continuousListen = useSettingsStore(
    state =>
      state.settings.voiceAssistantEnabled &&
      state.settings.cookingContinuousListen,
  );
  const hydrate = useCookingSessionStore(state => state.hydrate);
  const setStepIndex = useCookingSessionStore(state => state.setStepIndex);
  const setTimer = useCookingSessionStore(state => state.setTimer);
  const recipes = useRecipesStore(state => state.recipes);
  const products = useProductsStore(state => state.products);
  const equipment = useEquipmentStore(state => state.equipment);
  const [remainingSec, setRemainingSec] = useState<number | undefined>();

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useFocusEffect(
    useCallback(() => {
      activateKeepAwake();
      return () => {
        deactivateKeepAwake();
      };
    }, []),
  );

  const recipeById = useMemo(() => {
    const map = new Map(recipes.map(item => [item.id, item]));
    return (id: string) => map.get(id);
  }, [recipes]);

  const recipe = session
    ? recipes.find(item => item.id === session.recipeId)
    : undefined;

  const expanded = useMemo(() => {
    if (!recipe) {
      return undefined;
    }
    return expandRecipe(recipe, recipeById);
  }, [recipe, recipeById]);

  const steps = expanded?.ok ? expanded.value.steps : [];
  const stepIndex = session?.currentStepIndex ?? 0;
  const step = steps[stepIndex];
  const factor =
    recipe && session
      ? scaleFactor(session.servings, recipe.defaultServings)
      : 1;

  const stepEquipment = useMemo(() => {
    if (!step) {
      return [];
    }
    return step.equipmentIds
      .map(id => equipment.find(item => item.id === id)?.name)
      .filter((name): name is string => Boolean(name));
  }, [equipment, step]);

  const stepIngredients = useMemo(() => {
    if (!expanded?.ok || !step) {
      return [];
    }
    // Składniki całego przepisu skalowane — krok nie ma osobnej listy powiązań.
    return expanded.value.ingredients
      .filter(ingredient => !ingredient.optional)
      .slice(0, 8)
      .map(ingredient => {
        const product = ingredient.productId
          ? products.find(item => item.id === ingredient.productId)
          : undefined;
        const quantity = scaleQuantity(ingredient.quantity, factor);
        return {
          id: ingredient.id,
          label:
            ingredient.freeText ??
            product?.name ??
            t('cooking.session.unknownIngredient'),
          quantityLabel: formatQuantity(
            quantity,
            t(UNIT_LABEL_KEY[quantity.unit]),
          ),
        };
      });
  }, [expanded, factor, products, step, t]);

  useEffect(() => {
    if (!session?.timerEndsAt) {
      setRemainingSec(undefined);
      return;
    }
    const tick = () => {
      const left = Math.max(
        0,
        Math.ceil((session.timerEndsAt! - Date.now()) / 1000),
      );
      setRemainingSec(left);
      if (left <= 0) {
        void setTimer(undefined);
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [session?.timerEndsAt, setTimer]);

  const translateX = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{translateX: translateX.value}],
  }));

  const goTo = useCallback(
    async (next: number) => {
      if (next < 0 || next >= steps.length) {
        return;
      }
      translateX.value = withTiming(next > stepIndex ? -40 : 40, {duration: 120}, () => {
        translateX.value = withTiming(0, {duration: 160});
      });
      await setStepIndex(next);
    },
    [setStepIndex, stepIndex, steps.length, translateX],
  );

  const pan = Gesture.Pan().onEnd(event => {
    if (event.translationX < -60) {
      runOnJS(goTo)(stepIndex + 1);
    } else if (event.translationX > 60) {
      runOnJS(goTo)(stepIndex - 1);
    }
  });

  const onStartTimer = async () => {
    if (!step?.durationMinutes || !session) {
      return;
    }
    const endsAt = Date.now() + step.durationMinutes * 60_000;
    await setTimer(endsAt, stepIndex);
    await scheduleCookingTimerNotification({
      endsAt,
      title: t('cooking.timer.notificationTitle'),
      body: t('cooking.timer.notificationBody', {name: recipe?.name ?? ''}),
    });
  };

  const onStopTimer = async () => {
    await setTimer(undefined);
    await cancelCookingTimerNotification();
  };

  if (!session || !recipe) {
    return (
      <Screen>
        <AppBar
          title={t('cooking.session.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text>{t('cooking.session.missing')}</Text>
        <Button
          label={t('common.action.back')}
          onPress={() => navigation.navigate(Routes.recipeList)}
        />
      </Screen>
    );
  }

  if (!step || steps.length === 0) {
    return (
      <Screen>
        <AppBar
          title={recipe.name}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text>{t('cooking.session.noSteps')}</Text>
        <Button
          label={t('cooking.session.action.finish')}
          onPress={() => navigation.navigate(Routes.cookingFinish)}
        />
      </Screen>
    );
  }

  const isLast = stepIndex >= steps.length - 1;

  return (
    <Screen scrollable>
      <AppBar
        title={recipe.name}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
        trailing={
          <Button
            label={t('cooking.session.action.overview')}
            variant="ghost"
            fullWidth={false}
            onPress={() => navigation.navigate(Routes.cookingStepsOverview)}
          />
        }
      />

      <GestureDetector gesture={pan}>
        <Animated.View style={[{gap: theme.spacing.md}, animatedStyle]}>
          <Text variant="caption" color="textSecondary">
            {t('cooking.session.progress', {
              current: stepIndex + 1,
              total: steps.length,
            })}
          </Text>
          {continuousListen ? (
            <Badge label={t('cooking.session.continuousListen')} tone="info" />
          ) : null}
          <View
            style={{
              height: 6,
              borderRadius: 3,
              backgroundColor: theme.colors.surfaceVariant,
              overflow: 'hidden',
            }}>
            <View
              style={{
                width: `${((stepIndex + 1) / steps.length) * 100}%`,
                height: '100%',
                backgroundColor: theme.colors.primary,
              }}
            />
          </View>

          {step.fromRecipeName ? (
            <Badge label={step.fromRecipeName} tone="info" />
          ) : null}

          <Text
            variant="title"
            style={{fontSize: 22, lineHeight: 30}}>
            {step.description}
          </Text>

          {step.notes.map(note => (
            <Text
              key={`${note.kind}-${note.text}`}
              variant="body"
              color={note.kind === 'warning' ? 'danger' : 'info'}>
              {`${t(NOTE_KIND_LABEL_KEY[note.kind])}: ${note.text}`}
            </Text>
          ))}

          {stepIngredients.length > 0 ? (
            <View style={{gap: theme.spacing.xs}}>
              <Text variant="subtitle">
                {t('cooking.session.ingredientsTitle')}
              </Text>
              {stepIngredients.map(item => (
                <Text key={item.id} variant="body">
                  {item.label} — {item.quantityLabel}
                </Text>
              ))}
            </View>
          ) : null}

          {stepEquipment.length > 0 ? (
            <Text variant="caption" color="textSecondary">
              {t('cooking.session.equipment', {
                list: stepEquipment.join(', '),
              })}
            </Text>
          ) : null}

          {step.durationMinutes !== undefined ? (
            <View style={{gap: theme.spacing.sm}}>
              <Text variant="caption" color="textSecondary">
                {t('cooking.session.duration', {
                  count: step.durationMinutes,
                })}
              </Text>
              {remainingSec !== undefined ? (
                <Text variant="subtitle">
                  {t('cooking.timer.remaining', {
                    time: formatMmSs(remainingSec),
                  })}
                </Text>
              ) : null}
              {session.timerEndsAt ? (
                <Button
                  label={t('cooking.timer.action.stop')}
                  variant="secondary"
                  onPress={() => {
                    void onStopTimer();
                  }}
                />
              ) : (
                <Button
                  label={t('cooking.timer.action.start')}
                  variant="secondary"
                  onPress={() => {
                    void onStartTimer();
                  }}
                />
              )}
            </View>
          ) : null}

          <CenteredActions
            style={{
              flexDirection: 'row',
              gap: theme.spacing.sm,
              marginTop: theme.spacing.md,
            }}>
            <View style={{flex: 1}}>
              <Button
                label={t('cooking.session.action.prev')}
                variant="secondary"
                disabled={stepIndex === 0}
                onPress={() => {
                  void goTo(stepIndex - 1);
                }}
              />
            </View>
            <View style={{flex: 1}}>
              {isLast ? (
                <Button
                  label={t('cooking.session.action.finish')}
                  onPress={() => navigation.navigate(Routes.cookingFinish)}
                />
              ) : (
                <Button
                  label={t('cooking.session.action.next')}
                  onPress={() => {
                    void goTo(stepIndex + 1);
                  }}
                />
              )}
            </View>
          </CenteredActions>
        </Animated.View>
      </GestureDetector>
    </Screen>
  );
}

function formatMmSs(totalSec: number): string {
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
