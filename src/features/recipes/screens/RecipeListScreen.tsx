import React, {useMemo, useState} from 'react';
import {FlatList, useWindowDimensions, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Plus, Puzzle, Sparkles} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {matchByName} from '@/domain/search/matchName';
import {Recipe} from '@/domain/types';
import {RECIPE_KIND_LABEL_KEY} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Badge,
  Button,
  Chip,
  ChipRow,
  EmptyState,
  ListItem,
  Screen,
  SkeletonList,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';
import {useRegisterSideRailActions} from '@/features/shared/hooks/useRegisterSideRailActions';

import {useRecipesStore} from '../store/useRecipesStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const QUICK_RECIPE_MINUTES = 30;

/** Minimalna szerokość jednego CTA, by mieściły się obok siebie. */
const ACTION_BUTTON_MIN_WIDTH = 148;

type Filter = 'favorite' | 'alwaysReady' | 'quick';

export function RecipeListScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const {width: windowWidth} = useWindowDimensions();

  const recipes = useRecipesStore(state => state.recipes);
  const status = useRecipesStore(state => state.status);
  const hasError = useRecipesStore(state => state.hasError);

  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<readonly Filter[]>([]);
  const [tag, setTag] = useState<string | undefined>();

  const actionsSideBySide =
    windowWidth -
      theme.spacing.lg * 2 -
      theme.spacing.sm >=
    ACTION_BUTTON_MIN_WIDTH * 2;

  useRegisterSideRailActions(
    () => [
      {
        id: 'add',
        icon: Plus,
        accessibilityLabel: t('recipes.list.action.add'),
        onPress: () => navigation.navigate(Routes.recipeForm),
      },
    ],
    [navigation, t],
  );
  const usedTags = useMemo(() => {
    const present = new Set<string>();
    for (const recipe of recipes) {
      for (const candidate of recipe.tags) {
        present.add(candidate);
      }
    }
    return [...present].sort((left, right) => left.localeCompare(right, 'pl'));
  }, [recipes]);

  const toggleFilter = (candidate: Filter) =>
    setFilters(current =>
      current.includes(candidate)
        ? current.filter(item => item !== candidate)
        : [...current, candidate],
    );

  const filtered = useMemo(() => {
    const base = recipes.filter(recipe => {
      if (filters.includes('favorite') && !recipe.isFavorite) {
        return false;
      }
      if (filters.includes('alwaysReady') && !recipe.isAlwaysReady) {
        return false;
      }
      if (
        filters.includes('quick') &&
        (recipe.prepTimeMinutes === undefined ||
          recipe.prepTimeMinutes > QUICK_RECIPE_MINUTES)
      ) {
        return false;
      }
      return tag === undefined || recipe.tags.includes(tag);
    });

    if (query.trim().length === 0) {
      return [...base].sort((left, right) =>
        left.name.localeCompare(right.name, 'pl'),
      );
    }

    return matchByName(query, base, recipe => [
      recipe.name,
      ...recipe.tags,
    ]).map(match => match.item);
  }, [filters, query, recipes, tag]);

  const subtitleOf = (recipe: Recipe) =>
    [
      t(RECIPE_KIND_LABEL_KEY[recipe.kind]),
      t('recipes.list.servings', {count: recipe.defaultServings}),
      recipe.prepTimeMinutes !== undefined
        ? t('recipes.list.minutes', {count: recipe.prepTimeMinutes})
        : undefined,
    ]
      .filter(Boolean)
      .join(' · ');

  const renderRecipe = ({item}: {item: Recipe}) => (
    <ListItem
      title={item.name}
      subtitle={subtitleOf(item)}
      onPress={() =>
        navigation.navigate(Routes.recipeDetail, {recipeId: item.id})
      }
      trailing={
        <View style={{flexDirection: 'row', gap: theme.spacing.xs}}>
          {item.isFavorite ? (
            <Badge label={t('recipes.flag.favorite')} tone="success" />
          ) : null}
          {item.isAlwaysReady ? (
            <Badge label={t('recipes.flag.alwaysReady')} tone="info" />
          ) : null}
        </View>
      }
    />
  );

  return (
    <Screen padded={false}>
      <View style={{paddingTop: theme.spacing.lg}}>
        <View style={{paddingHorizontal: theme.spacing.lg}}>
          <AppBar title={t('recipes.list.title')} />
        </View>

        <View
          style={{
            flexDirection: actionsSideBySide ? 'row' : 'column',
            gap: theme.spacing.sm,
            paddingHorizontal: theme.spacing.lg,
          }}>
          <Button
            label={t('recipes.list.action.find')}
            variant="secondary"
            icon={Puzzle}
            fullWidth={false}
            style={
              actionsSideBySide
                ? {flex: 1, alignSelf: 'stretch'}
                : {alignSelf: 'stretch'}
            }
            onPress={() => navigation.navigate(Routes.recipeFind)}
          />
          <Button
            label={t('recipes.list.action.aiSuggest')}
            variant="secondary"
            icon={Sparkles}
            fullWidth={false}
            style={
              actionsSideBySide
                ? {flex: 1, alignSelf: 'stretch'}
                : {alignSelf: 'stretch'}
            }
            onPress={() => navigation.navigate(Routes.aiRecipeSuggest)}
          />
        </View>

        <View
          style={{
            paddingHorizontal: theme.spacing.lg,
            paddingTop: theme.spacing.md,
          }}>
          <TextField
            label={t('recipes.list.search.label')}
            placeholder={t('recipes.list.search.placeholder')}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />

          <ChipRow>
            <Chip
              label={t('recipes.list.filter.all')}
              selected={filters.length === 0 && tag === undefined}
              onPress={() => {
                setFilters([]);
                setTag(undefined);
              }}
            />
            <Chip
              label={t('recipes.list.filter.favorite')}
              selected={filters.includes('favorite')}
              onPress={() => toggleFilter('favorite')}
            />
            <Chip
              label={t('recipes.list.filter.alwaysReady')}
              selected={filters.includes('alwaysReady')}
              onPress={() => toggleFilter('alwaysReady')}
            />
            <Chip
              label={t('recipes.list.filter.quick')}
              selected={filters.includes('quick')}
              onPress={() => toggleFilter('quick')}
            />
            {usedTags.map(candidate => (
              <Chip
                key={candidate}
                label={candidate}
                selected={tag === candidate}
                onPress={() => setTag(tag === candidate ? undefined : candidate)}
              />
            ))}
          </ChipRow>

          {hasError ? (
            <Text variant="caption" color="danger">
              {t('recipes.list.error')}
            </Text>
          ) : null}
        </View>
      </View>

      {status === 'loading' && recipes.length === 0 ? (
        <View style={{padding: theme.spacing.lg}}>
          <SkeletonList count={5} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={recipe => recipe.id}
          renderItem={renderRecipe}
          contentContainerStyle={
            filtered.length === 0 ? {flexGrow: 1} : undefined
          }
          ListEmptyComponent={
            <EmptyState
              title={
                recipes.length === 0
                  ? t('recipes.list.empty.title')
                  : t('recipes.list.empty.filteredTitle')
              }
              description={
                recipes.length === 0
                  ? t('recipes.list.empty.description')
                  : t('recipes.list.empty.filteredDescription')
              }
              actionLabel={
                recipes.length === 0
                  ? t('recipes.list.action.add')
                  : undefined
              }
              onAction={
                recipes.length === 0
                  ? () => navigation.navigate(Routes.recipeForm)
                  : undefined
              }
            />
          }
        />
      )}
    </Screen>
  );
}
