import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Check, Square} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {recipeProductDemand} from '@/domain/recipes/recipeDemand';
import {usePlannedMealsStore} from '@/features/calendar/store/usePlannedMealsStore';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {formatQuantity} from '@/features/shared/format/quantity';
import {UNIT_LABEL_KEY} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Button,
  Screen,
  Text,
  useToast,
} from '@/ui/components';
import {minTouchSize, useTheme} from '@/ui/theme';

import {cancelCookingTimerNotification} from '../services/cookingTimerNotifications';
import {useCookingSessionStore} from '../store/useCookingSessionStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function CookingFinishScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const toast = useToast();

  const session = useCookingSessionStore(state => state.session);
  const clear = useCookingSessionStore(state => state.clear);
  const recipes = useRecipesStore(state => state.recipes);
  const products = useProductsStore(state => state.products);
  const consume = useInventoryStore(state => state.consume);
  const meals = usePlannedMealsStore(state => state.meals);
  const updateMeal = usePlannedMealsStore(state => state.update);

  const recipeById = useMemo(() => {
    const map = new Map(recipes.map(item => [item.id, item]));
    return (id: string) => map.get(id);
  }, [recipes]);

  const productById = useMemo(() => {
    const map = new Map(products.map(item => [item.id, item]));
    return (id: string) => map.get(id);
  }, [products]);

  const recipe = session
    ? recipes.find(item => item.id === session.recipeId)
    : undefined;

  const demands = useMemo(() => {
    if (!recipe || !session) {
      return [];
    }
    return recipeProductDemand(
      recipe,
      session.servings,
      recipeById,
      productById,
    );
  }, [productById, recipe, recipeById, session]);

  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const demandKey = demands.map(item => item.ingredientId).join('|');
  useEffect(() => {
    const initial: Record<string, boolean> = {};
    for (const demand of demands) {
      initial[demand.ingredientId] = true;
    }
    setSelected(initial);
    // demandKey identyfikuje zestaw składników bez resetu przy nowej referencji tablicy.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demandKey]);

  const toggle = (ingredientId: string) => {
    setSelected(current => ({
      ...current,
      [ingredientId]: !current[ingredientId],
    }));
  };

  const onConfirm = async () => {
    if (!session || !recipe) {
      return;
    }
    setBusy(true);
    try {
      await cancelCookingTimerNotification();

      for (const demand of demands) {
        if (!selected[demand.ingredientId]) {
          continue;
        }
        const product = demand.product;
        await consume({
          productId: demand.productId,
          quantity: demand.quantity,
          measurement: product?.measurement,
          type: 'CONSUME',
          reason: {kind: 'recipe', refId: recipe.id},
        });
      }

      if (session.plannedMealId) {
        const meal = meals.find(item => item.id === session.plannedMealId);
        if (meal) {
          await updateMeal(meal.id, {
            date: meal.date,
            slotIndex: meal.slotIndex,
            entries: meal.entries,
            status: 'cooked',
            note: meal.note,
          });
        }
      }

      await clear();
      toast.show({message: t('cooking.finish.done'), tone: 'success'});
      navigation.navigate(Routes.recipeDetail, {recipeId: recipe.id});
    } finally {
      setBusy(false);
    }
  };

  const onSkipConsume = async () => {
    if (!session || !recipe) {
      return;
    }
    setBusy(true);
    try {
      await cancelCookingTimerNotification();
      if (session.plannedMealId) {
        const meal = meals.find(item => item.id === session.plannedMealId);
        if (meal) {
          await updateMeal(meal.id, {
            date: meal.date,
            slotIndex: meal.slotIndex,
            entries: meal.entries,
            status: 'cooked',
            note: meal.note,
          });
        }
      }
      await clear();
      navigation.navigate(Routes.recipeDetail, {recipeId: recipe.id});
    } finally {
      setBusy(false);
    }
  };

  if (!session || !recipe) {
    return (
      <Screen>
        <AppBar
          title={t('cooking.finish.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text>{t('cooking.session.missing')}</Text>
      </Screen>
    );
  }

  return (
    <Screen scrollable>
      <AppBar
        title={t('cooking.finish.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.md}}>
        <Text variant="body" color="textSecondary">
          {t('cooking.finish.hint', {name: recipe.name})}
        </Text>

        {demands.map(demand => (
          <Pressable
            key={demand.ingredientId}
            onPress={() => toggle(demand.ingredientId)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.md,
              minHeight: minTouchSize,
            }}>
            {selected[demand.ingredientId] ? (
              <Check size={22} color={theme.colors.success} />
            ) : (
              <Square size={22} color={theme.colors.outline} />
            )}
            <View style={{flex: 1}}>
              <Text variant="bodyStrong">
                {demand.product?.name ??
                  demand.label ??
                  t('cooking.session.unknownIngredient')}
              </Text>
              <Text variant="caption" color="textSecondary">
                {formatQuantity(
                  demand.quantity,
                  t(UNIT_LABEL_KEY[demand.quantity.unit]),
                )}
              </Text>
            </View>
          </Pressable>
        ))}

        {demands.length === 0 ? (
          <Text color="textSecondary">{t('cooking.finish.emptyDemands')}</Text>
        ) : null}

        <Text variant="caption" color="textSecondary">
          {t('cooking.finish.leftoverHint')}
        </Text>

        <Button
          label={t('cooking.finish.action.confirm')}
          onPress={() => {
            void onConfirm();
          }}
          loading={busy}
        />
        <Button
          label={t('cooking.finish.action.skipConsume')}
          variant="secondary"
          onPress={() => {
            void onSkipConsume();
          }}
          disabled={busy}
        />
      </View>
    </Screen>
  );
}
