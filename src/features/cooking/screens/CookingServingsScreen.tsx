import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {parseDecimal} from '@/domain/text/parseNumber';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {AppBar, Button, Screen, Text, TextField} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useCookingSessionStore} from '../store/useCookingSessionStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function CookingServingsScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.cookingServings>>();
  const recipes = useRecipesStore(state => state.recipes);
  const start = useCookingSessionStore(state => state.start);

  const recipe = useMemo(
    () => recipes.find(item => item.id === route.params.recipeId),
    [recipes, route.params.recipeId],
  );

  const [servingsInput, setServingsInput] = useState(
    recipe ? String(recipe.defaultServings) : '1',
  );
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  if (!recipe) {
    return (
      <Screen>
        <AppBar
          title={t('cooking.servings.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text>{t('recipes.detail.missing')}</Text>
      </Screen>
    );
  }

  const onStart = async () => {
    const servings = parseDecimal(servingsInput);
    if (servings === undefined || servings <= 0) {
      setError(t('cooking.servings.error'));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await start({
        recipeId: recipe.id,
        servings,
        plannedMealId: route.params.plannedMealId,
      });
      navigation.replace(Routes.cookingSession);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('cooking.servings.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.md}}>
        <Text variant="subtitle">{recipe.name}</Text>
        <Text variant="body" color="textSecondary">
          {t('cooking.servings.hint')}
        </Text>
        <TextField
          label={t('cooking.servings.label')}
          value={servingsInput}
          onChangeText={setServingsInput}
          keyboardType="decimal-pad"
        />
        {error ? (
          <Text variant="caption" color="danger">
            {error}
          </Text>
        ) : null}
        <Button
          label={t('cooking.servings.action.start')}
          onPress={() => {
            void onStart();
          }}
          loading={busy}
        />
      </View>
    </Screen>
  );
}
