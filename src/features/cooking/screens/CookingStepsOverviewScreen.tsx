import React, {useMemo} from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {expandRecipe} from '@/domain/recipes/expand';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {
  AppBar,
  Badge,
  ListItem,
  Screen,
  Text,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useCookingSessionStore} from '../store/useCookingSessionStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function CookingStepsOverviewScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const session = useCookingSessionStore(state => state.session);
  const setStepIndex = useCookingSessionStore(state => state.setStepIndex);
  const recipes = useRecipesStore(state => state.recipes);

  const recipeById = useMemo(() => {
    const map = new Map(recipes.map(item => [item.id, item]));
    return (id: string) => map.get(id);
  }, [recipes]);

  const recipe = session
    ? recipes.find(item => item.id === session.recipeId)
    : undefined;

  const steps = useMemo(() => {
    if (!recipe) {
      return [];
    }
    const expanded = expandRecipe(recipe, recipeById);
    return expanded.ok ? expanded.value.steps : [];
  }, [recipe, recipeById]);

  return (
    <Screen scrollable>
      <AppBar
        title={t('cooking.overview.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.sm}}>
        {steps.map((step, index) => (
          <ListItem
            key={step.id}
            title={t('cooking.overview.step', {number: index + 1})}
            subtitle={step.description}
            trailing={
              step.fromRecipeName ? (
                <Badge label={step.fromRecipeName} tone="info" />
              ) : session?.currentStepIndex === index ? (
                <Badge label={t('cooking.overview.current')} tone="success" />
              ) : undefined
            }
            onPress={() => {
              void setStepIndex(index).then(() =>
                navigation.navigate(Routes.cookingSession),
              );
            }}
          />
        ))}
        {steps.length === 0 ? (
          <Text color="textSecondary">{t('cooking.session.noSteps')}</Text>
        ) : null}
      </View>
    </Screen>
  );
}
