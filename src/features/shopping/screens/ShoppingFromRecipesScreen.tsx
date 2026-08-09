import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {buildShoppingItems, sortByCategory} from '@/domain/shopping/buildList';
import {
  computeRequirements,
  RecipeSelection,
} from '@/domain/shopping/requirements';
import {parseDecimal} from '@/domain/text/parseNumber';
import {Id, ShoppingListItem} from '@/domain/types';
import {useRecipeContext} from '@/features/recipes/hooks/useRecipeContext';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {formatDate} from '@/features/shared/format/date';
import {formatQuantity} from '@/features/shared/format/quantity';
import {createLocalId} from '@/features/shared/id';
import {UNIT_LABEL_KEY} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  ListItem,
  Screen,
  Sheet,
  Text,
  TextField,
  useToast,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useShoppingStore} from '../store/useShoppingStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function ShoppingFromRecipesScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.shoppingFromRecipes>>();
  const toast = useToast();

  const context = useRecipeContext();
  const lists = useShoppingStore(state => state.lists);
  const createList = useShoppingStore(state => state.create);
  const setItems = useShoppingStore(state => state.setItems);
  const grouping = useSettingsStore(state => state.settings.shoppingGrouping);

  const [selected, setSelected] = useState<readonly Id[]>(
    route.params?.recipeId ? [route.params.recipeId] : [],
  );
  const [servingsById, setServingsById] = useState<Record<Id, string>>({});
  const [includeAlwaysReady, setIncludeAlwaysReady] = useState(true);
  const [targetListId, setTargetListId] = useState<Id | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [recipePickerOpen, setRecipePickerOpen] = useState(false);

  const candidates = useMemo(
    () => context.recipes.filter(recipe => recipe.kind !== 'base'),
    [context.recipes],
  );

  const openLists = useMemo(
    () => lists.filter(list => list.status !== 'done'),
    [lists],
  );

  const selections = useMemo<RecipeSelection[]>(() => {
    return selected
      .map(id => context.recipeById(id))
      .filter(recipe => recipe !== undefined)
      .map(recipe => {
        const raw = servingsById[recipe.id];
        const parsed = raw === undefined ? undefined : parseDecimal(raw);
        return {
          recipe,
          servings: parsed !== undefined && parsed > 0 ? parsed : undefined,
        };
      });
  }, [context, selected, servingsById]);

  const requirements = useMemo(
    () =>
      computeRequirements({
        selections,
        alwaysReadyRecipes: includeAlwaysReady
          ? context.recipes.filter(recipe => recipe.isAlwaysReady)
          : undefined,
        context,
      }),
    [context, includeAlwaysReady, selections],
  );

  const generatedItems = useMemo(
    () =>
      buildShoppingItems({
        requirements,
        productById: context.productById,
        nextId: () => createLocalId('item'),
      }),
    [context.productById, requirements],
  );

  const toggleRecipe = (id: Id) =>
    setSelected(current =>
      current.includes(id)
        ? current.filter(candidate => candidate !== id)
        : [...current, id],
    );

  const selectedRecipes = useMemo(
    () =>
      selected
        .map(id => context.recipeById(id))
        .filter(recipe => recipe !== undefined),
    [context, selected],
  );

  const labelOf = (item: ShoppingListItem): string =>
    item.productId
      ? context.productById(item.productId)?.name ?? ''
      : item.freeText ?? '';

  /**
   * Braki dopisujemy do wskazanej listy, a nie zastępujemy jej zawartości —
   * użytkownik mógł już coś dopisać ręcznie. Pozycje tego samego produktu
   * scalamy, żeby nie kupować dwa razy.
   */
  const addToList = async () => {
    if (selections.length === 0) {
      setError(t('shopping.fromRecipes.error.noSelection'));
      return;
    }

    setError(undefined);
    setIsSaving(true);

    const listId =
      targetListId ??
      (await createList({
        name: t('shopping.lists.defaultName', {date: formatDate(new Date())}),
        status: 'draft',
        grouping,
        items: [],
        generatedAt: new Date(),
      }));

    if (listId === undefined) {
      setIsSaving(false);
      setError(t('shopping.fromRecipes.error.save'));
      return;
    }

    const target = lists.find(list => list.id === listId);
    const merged = mergeItems(target?.items ?? [], generatedItems);
    const saved = await setItems(listId, merged);
    setIsSaving(false);

    if (!saved) {
      setError(t('shopping.fromRecipes.error.save'));
      return;
    }

    toast.show({message: t('shopping.fromRecipes.added'), tone: 'success'});
    navigation.navigate(Routes.shoppingListDetail, {listId});
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('shopping.fromRecipes.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">
            {t('shopping.fromRecipes.selectRecipes')}
          </Text>
          {candidates.length === 0 ? (
            <Text variant="caption" color="textSecondary">
              {t('shopping.fromRecipes.noRecipes')}
            </Text>
          ) : (
            <>
              {selectedRecipes.length > 0 ? (
                <ChipRow contentContainerStyle={{paddingVertical: theme.spacing.xs}}>
                  {selectedRecipes.map(recipe => (
                    <Chip
                      key={recipe.id}
                      label={recipe.name}
                      selected
                      onPress={() => toggleRecipe(recipe.id)}
                    />
                  ))}
                </ChipRow>
              ) : null}
              <Button
                label={t('shopping.fromRecipes.action.addRecipe')}
                variant="secondary"
                onPress={() => setRecipePickerOpen(true)}
              />
            </>
          )}
        </View>

        {selections.map(selection => (
          <TextField
            key={selection.recipe.id}
            label={t('shopping.fromRecipes.servings', {
              name: selection.recipe.name,
            })}
            value={
              servingsById[selection.recipe.id] ??
              String(selection.recipe.defaultServings)
            }
            onChangeText={value =>
              setServingsById(current => ({
                ...current,
                [selection.recipe.id]: value,
              }))
            }
            keyboardType="number-pad"
          />
        ))}

        <View style={{gap: theme.spacing.sm}}>
          <Chip
            label={t('shopping.fromRecipes.alwaysReady')}
            selected={includeAlwaysReady}
            onPress={() => setIncludeAlwaysReady(!includeAlwaysReady)}
          />
          <Text variant="caption" color="textSecondary">
            {t('shopping.fromRecipes.alwaysReadyHint')}
          </Text>
        </View>

        <View style={{gap: theme.spacing.md}}>
          <Text variant="subtitle">{t('shopping.fromRecipes.resultTitle')}</Text>

          {requirements.brokenRecipeIds.length > 0 ? (
            <Text variant="caption" color="danger">
              {t('shopping.fromRecipes.broken', {
                count: requirements.brokenRecipeIds.length,
              })}
            </Text>
          ) : null}

          {generatedItems.length === 0 ? (
            <Text variant="caption" color="success">
              {t('shopping.fromRecipes.nothingMissing')}
            </Text>
          ) : (
            <>
              <Text variant="caption" color="textSecondary">
                {t('shopping.fromRecipes.rounded')}
              </Text>

              {generatedItems.map(item => (
                <Card key={item.id}>
                  <View style={{gap: theme.spacing.xs}}>
                    <Text variant="bodyStrong">{labelOf(item)}</Text>
                    <Text variant="caption" color="textSecondary">
                      {formatQuantity(
                        item.quantity,
                        t(UNIT_LABEL_KEY[item.quantity.unit]),
                      )}
                    </Text>
                    {item.sources.some(
                      source => source.kind === 'always_ready',
                    ) ? (
                      <Badge
                        label={t('recipes.flag.alwaysReady')}
                        tone="info"
                      />
                    ) : null}
                    {item.productId === undefined ? (
                      <Badge label={t('recipes.detail.freeText')} tone="info" />
                    ) : null}
                  </View>
                </Card>
              ))}
            </>
          )}
        </View>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="caption" color="textSecondary">
            {t('shopping.fromRecipes.target.label')}
          </Text>
          <ChipRow>
            <Chip
              label={t('shopping.fromRecipes.target.new')}
              selected={targetListId === undefined}
              onPress={() => setTargetListId(undefined)}
            />
            {openLists.map(list => (
              <Chip
                key={list.id}
                label={list.name}
                selected={targetListId === list.id}
                onPress={() => setTargetListId(list.id)}
              />
            ))}
          </ChipRow>
        </View>

        {error ? (
          <Text variant="caption" color="danger">
            {error}
          </Text>
        ) : null}

        <Button
          label={t('shopping.fromRecipes.action.add')}
          onPress={() => void addToList()}
          loading={isSaving}
          disabled={generatedItems.length === 0}
        />
      </View>

      <Sheet
        visible={recipePickerOpen}
        title={t('shopping.fromRecipes.action.addRecipe')}
        onClose={() => setRecipePickerOpen(false)}
        closeAccessibilityLabel={t('common.action.cancel')}>
        <View>
          {candidates.map(recipe => (
            <ListItem
              key={recipe.id}
              title={recipe.name}
              trailingText={
                selected.includes(recipe.id)
                  ? t('common.picker.selected')
                  : undefined
              }
              onPress={() => toggleRecipe(recipe.id)}
            />
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}

/**
 * Scalanie po produkcie: dwie pozycje na ten sam produkt to jedna pozycja
 * z sumą ilości (o ile jednostki są te same) i połączonymi źródłami. Pozycje
 * tekstowe scalamy po treści, bo nic innego ich nie identyfikuje.
 */
function mergeItems(
  existing: readonly ShoppingListItem[],
  incoming: readonly ShoppingListItem[],
): ShoppingListItem[] {
  const result = existing.map(item => ({...item}));

  for (const item of incoming) {
    const match = result.find(candidate =>
      item.productId
        ? candidate.productId === item.productId &&
          candidate.quantity.unit === item.quantity.unit
        : candidate.productId === undefined &&
          candidate.freeText === item.freeText &&
          candidate.quantity.unit === item.quantity.unit,
    );

    if (!match) {
      result.push({...item});
      continue;
    }

    match.quantity = {
      amount: match.quantity.amount + item.quantity.amount,
      unit: match.quantity.unit,
    };
    match.canonical = {
      amount: match.canonical.amount + item.canonical.amount,
      unit: match.canonical.unit,
    };
    match.sources = [...match.sources, ...item.sources];
  }

  return sortByCategory(result);
}
