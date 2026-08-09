import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {
  applyAiIngredientChanges,
  isKcalGoalMet,
  parseKcalGoal,
} from '@/domain/recipes/applyAiModification';
import {expandRecipe} from '@/domain/recipes/expand';
import {recipeNutrition} from '@/domain/nutrition/recipeNutrition';
import {Unit} from '@/domain/types';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {modifyRecipe} from '@/services/ai/useCases/modifyRecipe';
import {RecipeModificationResponse} from '@/services/ai/schemas';
import {
  AppBar,
  Button,
  Card,
  Screen,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {AiProposalBanner} from '../components/AiProposalBanner';
import {AiRequestStatus} from '../components/AiRequestStatus';
import {useAiRequest} from '../hooks/useAiRequest';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function AiRecipeModifyScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.aiRecipeModify>>();
  const recipes = useRecipesStore(state => state.recipes);
  const products = useProductsStore(state => state.products);
  const recipe = recipes.find(item => item.id === route.params.recipeId);
  const request = useAiRequest<RecipeModificationResponse>();
  const [goal, setGoal] = useState('');

  const productById = useMemo(() => {
    const map = new Map(products.map(product => [product.id, product]));
    return (id: string) => map.get(id);
  }, [products]);

  const recipeById = useMemo(() => {
    const map = new Map(recipes.map(item => [item.id, item]));
    return (id: string) => map.get(id);
  }, [recipes]);

  const currentNutrition = useMemo(() => {
    if (!recipe) {
      return undefined;
    }
    const expanded = expandRecipe(recipe, recipeById);
    if (!expanded.ok) {
      return undefined;
    }
    return recipeNutrition(recipe, expanded.value.ingredients, productById);
  }, [productById, recipe, recipeById]);

  const verified = useMemo(() => {
    if (!recipe || !request.value) {
      return undefined;
    }
    const expanded = expandRecipe(recipe, recipeById);
    if (!expanded.ok) {
      return undefined;
    }
    const nameOf = (ingredient: (typeof expanded.value.ingredients)[number]) =>
      ingredient.freeText ??
      productById(ingredient.productId ?? '')?.name ??
      ingredient.id;

    const base = expanded.value.ingredients.map(ingredient => ({
      name: nameOf(ingredient),
      amount: ingredient.quantity.amount,
      unit: ingredient.quantity.unit as Unit,
      productId: ingredient.productId,
    }));
    const changed = applyAiIngredientChanges(
      base,
      request.value.modifiedIngredients,
    );
    const patched = expanded.value.ingredients.map(ingredient => {
      const label = nameOf(ingredient);
      const match = changed.find(
        item => item.name.toLowerCase() === label.toLowerCase(),
      );
      if (!match) {
        return ingredient;
      }
      return {
        ...ingredient,
        freeText: match.name,
        quantity: {amount: match.amount, unit: match.unit},
        productId: match.productId ?? ingredient.productId,
      };
    });
    const nutrition = recipeNutrition(recipe, patched, productById);
    const goalMax = parseKcalGoal(goal);
    return {
      nutrition,
      goalMax,
      met: isKcalGoalMet(goalMax, nutrition.perServing.kcal),
    };
  }, [goal, productById, recipe, recipeById, request.value]);

  if (!recipe) {
    return (
      <Screen>
        <AppBar
          title={t('ai.recipeModify.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text>{t('recipes.detail.missing')}</Text>
      </Screen>
    );
  }

  const onAsk = () => {
    const expanded = expandRecipe(recipe, recipeById);
    if (!expanded.ok) {
      return;
    }
    void request.run(signal =>
      modifyRecipe(
        {
          recipe: {
            name: recipe.name,
            ingredients: expanded.value.ingredients.map(ingredient => ({
              name:
                ingredient.freeText ??
                productById(ingredient.productId ?? '')?.name ??
                ingredient.id,
              amount: ingredient.quantity.amount,
              unit: ingredient.quantity.unit,
            })),
            steps: recipe.steps.map(step => ({
              order: step.order,
              description: step.description,
            })),
          },
          goal,
          currentPerServing: currentNutrition?.perServing,
        },
        {signal},
      ),
    );
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('ai.recipeModify.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.md}}>
        <Text variant="body" color="textSecondary">
          {t('ai.recipeModify.hint', {name: recipe.name})}
        </Text>

        <TextField
          label={t('ai.recipeModify.goalLabel')}
          placeholder={t('ai.recipeModify.goalPlaceholder')}
          value={goal}
          onChangeText={setGoal}
        />

        {currentNutrition?.perServing.kcal !== undefined ? (
          <Text variant="caption" color="textSecondary">
            {t('ai.recipeModify.currentKcal', {
              kcal: Math.round(currentNutrition.perServing.kcal),
            })}
          </Text>
        ) : null}

        <Button
          label={t('ai.recipeModify.action.ask')}
          onPress={onAsk}
          loading={request.loading}
          disabled={goal.trim().length === 0}
        />

        <AiRequestStatus
          loading={request.loading}
          error={request.error}
          onCancel={request.cancel}
        />

        {request.value ? (
          <Card status="info">
            <AiProposalBanner />
            <Text variant="body">{request.value.rationale}</Text>
            {request.value.modifiedIngredients.map(item => (
              <Text key={`${item.action}-${item.name}`} variant="caption">
                {item.action}: {item.name}
                {item.with ? ` → ${item.with}` : ''}
                {item.amount !== undefined
                  ? ` (${item.amount} ${item.unit ?? ''})`
                  : ''}
              </Text>
            ))}
            {verified?.nutrition.perServing.kcal !== undefined ? (
              <Text variant="subtitle">
                {t('ai.recipeModify.actualKcal', {
                  kcal: Math.round(verified.nutrition.perServing.kcal),
                })}
              </Text>
            ) : null}
            {verified?.met === true ? (
              <Text variant="caption" color="success">
                {t('ai.recipeModify.goalMet')}
              </Text>
            ) : null}
            {verified?.met === false ? (
              <Text variant="caption" color="warning">
                {t('ai.recipeModify.goalMissed')}
              </Text>
            ) : null}
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}
