import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {expandRecipe, scaleFactor} from '@/domain/recipes/expand';
import {matchRecipe} from '@/domain/recipes/match';
import {parseDecimal} from '@/domain/text/parseNumber';
import {Id} from '@/domain/types';
import {scaleQuantity} from '@/domain/units/convert';
import {NutritionSummary} from '@/features/shared/components/NutritionSummary';
import {formatQuantity} from '@/features/shared/format/quantity';
import {
  NOTE_KIND_LABEL_KEY,
  RECIPE_KIND_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Badge,
  Button,
  Card,
  Chip,
  Screen,
  Text,
  TextField,
  useToast,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {RecipePhotoGallery} from '../components/RecipePhotoGallery';
import {useRecipeContext} from '../hooks/useRecipeContext';
import {useRecipeNutrition} from '../hooks/useRecipeNutrition';
import {useRecipesStore} from '../store/useRecipesStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function RecipeDetailScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.recipeDetail>>();
  const {recipeId} = route.params;
  const toast = useToast();

  const context = useRecipeContext();
  const setFlags = useRecipesStore(state => state.setFlags);
  const removeRecipe = useRecipesStore(state => state.remove);

  const recipe = context.recipeById(recipeId);
  const [servingsInput, setServingsInput] = useState(
    recipe ? String(recipe.defaultServings) : '1',
  );

  const servings = useMemo(() => {
    const parsed = parseDecimal(servingsInput);
    return parsed !== undefined && parsed > 0
      ? parsed
      : recipe?.defaultServings ?? 1;
  }, [recipe?.defaultServings, servingsInput]);

  const expanded = useMemo(
    () => (recipe ? expandRecipe(recipe, context.recipeById) : undefined),
    [context, recipe],
  );

  const match = useMemo(
    () => (recipe ? matchRecipe(recipe, context, {servings}) : undefined),
    [context, recipe, servings],
  );

  const ingredients = expanded?.ok ? expanded.value.ingredients : [];

  const nutrition = useRecipeNutrition({
    recipe: recipe ?? EMPTY_RECIPE_FALLBACK,
    ingredients,
    productById: context.productById,
    servings,
  });

  if (!recipe) {
    return (
      <Screen scrollable>
        <AppBar
          title={t('recipes.detail.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text variant="body" color="textSecondary">
          {t('recipes.detail.missing')}
        </Text>
      </Screen>
    );
  }

  const missingById = new Map(
    (match?.missing ?? []).map(entry => [entry.ingredientId, entry]),
  );
  const unknownById = new Map(
    (match?.unknown ?? []).map(entry => [entry.ingredientId, entry]),
  );

  const missingEquipmentNames = (match?.missingEquipmentIds ?? [])
    .map(id => context.equipment.find(item => item.id === id)?.name)
    .filter((name): name is string => name !== undefined);

  const factor = scaleFactor(servings, recipe.defaultServings);

  const equipmentNames = (expanded?.ok ? expanded.value.equipmentIds : [])
    .map((id: Id) => context.equipment.find(item => item.id === id)?.name)
    .filter((name): name is string => name !== undefined);

  const toggleFlag = async (flag: 'isFavorite' | 'isAlwaysReady') => {
    const done = await setFlags(recipe.id, {[flag]: !recipe[flag]});
    if (!done) {
      toast.show({message: t('recipes.detail.error.save'), tone: 'danger'});
    }
  };

  const deleteRecipe = async () => {
    const done = await removeRecipe(recipe.id);
    if (!done) {
      toast.show({message: t('recipes.detail.error.save'), tone: 'danger'});
      return;
    }
    navigation.goBack();
  };

  return (
    <Screen scrollable>
      <AppBar
        title={recipe.name}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
          <Badge label={t(RECIPE_KIND_LABEL_KEY[recipe.kind])} />
          {recipe.tags.map(tag => (
            <Badge key={tag} label={tag} />
          ))}
        </View>

        {recipe.description ? (
          <Text variant="body">{recipe.description}</Text>
        ) : null}

        <RecipePhotoGallery recipeId={recipe.id} paths={recipe.photos} />

        <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
          <Chip
            label={t('recipes.flag.favorite')}
            selected={recipe.isFavorite}
            onPress={() => void toggleFlag('isFavorite')}
          />
          <Chip
            label={t('recipes.flag.alwaysReady')}
            selected={recipe.isAlwaysReady}
            onPress={() => void toggleFlag('isAlwaysReady')}
          />
        </View>

        {match?.compositionError ? (
          <Text variant="caption" color="danger">
            {t('recipes.find.compositionError')}
          </Text>
        ) : null}

        <TextField
          label={t('recipes.detail.servingsLabel')}
          value={servingsInput}
          onChangeText={setServingsInput}
          keyboardType="number-pad"
        />

        <View style={{gap: theme.spacing.md}}>
          <Text variant="subtitle">{t('recipes.detail.ingredientsTitle')}</Text>
          {factor !== 1 ? (
            <Text variant="caption" color="textSecondary">
              {t('recipes.detail.ingredientsScaled', {count: servings})}
            </Text>
          ) : null}

          {ingredients.map(ingredient => {
            const product = ingredient.productId
              ? context.productById(ingredient.productId)
              : undefined;
            const scaled = scaleQuantity(ingredient.quantity, factor);
            const missing = missingById.get(ingredient.id);
            const unknown = unknownById.get(ingredient.id);
            const stock = product ? context.stockOf(product.id) : undefined;

            return (
              <Card
                key={ingredient.id}
                status={
                  unknown ? 'info' : missing ? 'warning' : 'success'
                }>
                <View style={{gap: theme.spacing.xs}}>
                  <Text variant="bodyStrong">
                    {product?.name ??
                      ingredient.freeText ??
                      t('recipes.detail.freeText')}
                  </Text>
                  <Text variant="caption" color="textSecondary">
                    {formatQuantity(scaled, t(UNIT_LABEL_KEY[scaled.unit]))}
                  </Text>

                  {ingredient.fromRecipeName ? (
                    <Badge label={ingredient.fromRecipeName} tone="neutral" />
                  ) : null}
                  {ingredient.optional ? (
                    <Badge label={t('recipes.detail.optional')} tone="info" />
                  ) : null}

                  {unknown ? (
                    <Text variant="caption" color="info">
                      {t('recipes.detail.stockUnknown')}
                    </Text>
                  ) : missing ? (
                    <Text variant="caption" color="warning">
                      {t('recipes.detail.stockMissing', {
                        amount: formatQuantity(
                          missing.shortage,
                          t(UNIT_LABEL_KEY[missing.shortage.unit]),
                        ),
                      })}
                    </Text>
                  ) : stock ? (
                    <Text variant="caption" color="success">
                      {t('recipes.detail.stockHave', {
                        amount: formatQuantity(
                          stock.canonical,
                          t(UNIT_LABEL_KEY[stock.canonical.unit]),
                        ),
                      })}
                    </Text>
                  ) : null}

                  {ingredient.note ? (
                    <Text variant="caption" color="textSecondary">
                      {ingredient.note}
                    </Text>
                  ) : null}
                </View>
              </Card>
            );
          })}
        </View>

        {expanded?.ok && expanded.value.baseRecipes.length > 0 ? (
          <View style={{gap: theme.spacing.sm}}>
            <Text variant="subtitle">{t('recipes.detail.basesTitle')}</Text>
            <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
              {expanded.value.baseRecipes.map(base => (
                <Chip
                  key={base.id}
                  label={base.name}
                  onPress={() =>
                    navigation.push(Routes.recipeDetail, {recipeId: base.id})
                  }
                />
              ))}
            </View>
          </View>
        ) : null}

        <NutritionSummary
          title={t('nutrition.perServing')}
          facts={nutrition.nutrition.perServing}
          balance={nutrition.balance}
          coverage={{
            counted: nutrition.nutrition.countedIngredients,
            total: nutrition.nutrition.totalIngredients,
          }}
        />

        {equipmentNames.length > 0 ? (
          <View style={{gap: theme.spacing.sm}}>
            <Text variant="subtitle">{t('recipes.detail.equipmentTitle')}</Text>
            <Text variant="body">{equipmentNames.join(', ')}</Text>
            {missingEquipmentNames.length > 0 ? (
              <Text variant="caption" color="warning">
                {t('recipes.detail.equipmentMissing', {
                  names: missingEquipmentNames.join(', '),
                })}
              </Text>
            ) : null}
          </View>
        ) : null}

        {expanded?.ok && expanded.value.steps.length > 0 ? (
          <View style={{gap: theme.spacing.md}}>
            <Text variant="subtitle">{t('recipes.detail.stepsTitle')}</Text>
            {expanded.value.steps.map(step => (
              <Card key={`${step.fromRecipeId ?? 'own'}-${step.id}`}>
                <View style={{gap: theme.spacing.xs}}>
                  <Text variant="bodyStrong">
                    {t('recipes.form.stepItem.number', {number: step.order})}
                  </Text>
                  {step.fromRecipeName ? (
                    <Badge label={step.fromRecipeName} tone="neutral" />
                  ) : null}
                  <Text variant="body">{step.description}</Text>
                  {step.durationMinutes !== undefined ? (
                    <Text variant="caption" color="textSecondary">
                      {t('recipes.detail.stepDuration', {
                        count: step.durationMinutes,
                      })}
                    </Text>
                  ) : null}
                  {step.notes.map(note => (
                    <Text
                      key={note.text}
                      variant="caption"
                      color={note.kind === 'warning' ? 'danger' : 'info'}>
                      {`${t(NOTE_KIND_LABEL_KEY[note.kind])}: ${note.text}`}
                    </Text>
                  ))}
                </View>
              </Card>
            ))}
          </View>
        ) : null}

        {expanded?.ok && expanded.value.notes.length > 0 ? (
          <View style={{gap: theme.spacing.sm}}>
            <Text variant="subtitle">{t('recipes.detail.notesTitle')}</Text>
            {expanded.value.notes.map(note => (
              <Text
                key={note.text}
                variant="caption"
                color={note.kind === 'warning' ? 'danger' : 'info'}>
                {`${t(NOTE_KIND_LABEL_KEY[note.kind])}: ${note.text}`}
              </Text>
            ))}
          </View>
        ) : null}

        <Button
          label={t('recipes.detail.action.cook')}
          onPress={() =>
            navigation.navigate(Routes.cookingServings, {recipeId: recipe.id})
          }
        />

        <Button
          label={t('recipes.detail.action.addToShopping')}
          variant="secondary"
          onPress={() =>
            navigation.navigate(Routes.shoppingFromRecipes, {
              recipeId: recipe.id,
            })
          }
        />

        {(match?.missing?.length ?? 0) > 0 ? (
          <Button
            label={t('recipes.detail.action.aiSubstitute')}
            variant="secondary"
            onPress={() => {
              const first = match?.missing?.[0];
              const ingredient = ingredients.find(
                item => item.id === first?.ingredientId,
              );
              navigation.navigate(Routes.aiSubstitute, {
                missingName:
                  ingredient?.freeText ??
                  (ingredient?.productId
                    ? context.productById(ingredient.productId)?.name
                    : undefined) ??
                  t('recipes.detail.missingIngredient'),
                amount: ingredient?.quantity.amount,
                unit: ingredient?.quantity.unit,
                recipeName: recipe.name,
              });
            }}
          />
        ) : null}

        <Button
          label={t('recipes.detail.action.aiModify')}
          variant="secondary"
          onPress={() =>
            navigation.navigate(Routes.aiRecipeModify, {recipeId: recipe.id})
          }
        />

        <Button
          label={t('recipes.detail.action.edit')}
          onPress={() =>
            navigation.navigate(Routes.recipeForm, {recipeId: recipe.id})
          }
        />

        <View style={{gap: theme.spacing.sm}}>
          <Button
            label={t('recipes.detail.action.delete')}
            variant="secondary"
            onPress={() => void deleteRecipe()}
          />
          <Text variant="caption" color="textSecondary">
            {t('recipes.detail.deleteHint')}
          </Text>
        </View>

      </View>
    </Screen>
  );
}

/**
 * Hooki muszą się wywołać także wtedy, gdy przepis zniknął w trakcie oglądania
 * (usunięty na innym urządzeniu). Zastępczy przepis służy tylko temu — ekran
 * i tak renderuje wtedy komunikat o braku.
 */
const EMPTY_RECIPE_FALLBACK = {
  id: '',
  name: '',
  nameNormalized: '',
  kind: 'complete' as const,
  tags: [],
  photos: [],
  baseRecipeIds: [],
  ingredients: [],
  equipmentIds: [],
  steps: [],
  notes: [],
  defaultServings: 1,
  isFavorite: false,
  isAlwaysReady: false,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  schemaVersion: 1,
};
