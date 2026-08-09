import React, {useMemo, useState} from 'react';
import {FlatList, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {MatchBucket, matchRecipes, RecipeMatch} from '@/domain/recipes/match';
import {parseDecimal} from '@/domain/text/parseNumber';
import {formatQuantity} from '@/features/shared/format/quantity';
import {UNIT_LABEL_KEY} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  Screen,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useRecipeContext} from '../hooks/useRecipeContext';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const BUCKETS: readonly MatchBucket[] = ['READY', 'ALMOST', 'NOT_AVAILABLE'];

const BUCKET_LABEL_KEY = {
  READY: 'recipes.find.bucket.ready',
  ALMOST: 'recipes.find.bucket.almost',
  NOT_AVAILABLE: 'recipes.find.bucket.notAvailable',
} as const satisfies Record<MatchBucket, string>;

const BUCKET_STATUS = {
  READY: 'success',
  ALMOST: 'warning',
  NOT_AVAILABLE: 'danger',
} as const;

export function FindRecipeScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const context = useRecipeContext();

  const [servingsInput, setServingsInput] = useState('');
  const [bucket, setBucket] = useState<MatchBucket>('READY');

  const servings = useMemo(() => {
    const parsed = parseDecimal(servingsInput);
    return parsed !== undefined && parsed > 0 ? parsed : undefined;
  }, [servingsInput]);

  /**
   * Przepisy bazowe to półprodukty, nie dania — na liście „co mogę zrobić"
   * byłyby szumem. Wchodzą do wyniku przez kompozycję dania, które ich używa.
   */
  const matches = useMemo(
    () =>
      matchRecipes(
        context.recipes.filter(recipe => recipe.kind !== 'base'),
        context,
        {servings},
      ),
    [context, servings],
  );

  const counts = useMemo(() => {
    const result: Record<MatchBucket, number> = {
      READY: 0,
      ALMOST: 0,
      NOT_AVAILABLE: 0,
    };
    for (const match of matches) {
      result[match.bucket] += 1;
    }
    return result;
  }, [matches]);

  const visible = matches.filter(match => match.bucket === bucket);

  const renderMatch = ({item}: {item: RecipeMatch}) => (
    <View style={{paddingHorizontal: theme.spacing.lg}}>
      <Card
        status={BUCKET_STATUS[item.bucket]}
        onPress={() =>
          navigation.navigate(Routes.recipeDetail, {recipeId: item.recipe.id})
        }>
        <View style={{gap: theme.spacing.xs}}>
          <Text variant="bodyStrong">{item.recipe.name}</Text>

          <View style={{flexDirection: 'row', gap: theme.spacing.xs}}>
            {item.recipe.isFavorite ? (
              <Badge label={t('recipes.flag.favorite')} tone="success" />
            ) : null}
            {item.missingEquipmentIds.length > 0 ? (
              <Badge label={t('recipes.find.missingEquipment')} tone="warning" />
            ) : null}
          </View>

          {item.compositionError ? (
            <Text variant="caption" color="danger">
              {t('recipes.find.compositionError')}
            </Text>
          ) : null}

          {item.missing.length > 0 ? (
            <>
              <Text variant="caption" color="warning">
                {t('recipes.find.missing', {count: item.missing.length})}
              </Text>
              {item.missing.map(entry => (
                <Text
                  key={entry.ingredientId}
                  variant="caption"
                  color="textSecondary">
                  {`${entry.productName ?? ''} — ${formatQuantity(
                    entry.shortage,
                    t(UNIT_LABEL_KEY[entry.shortage.unit]),
                  )}`}
                </Text>
              ))}
            </>
          ) : null}

          {item.unknown.length > 0 ? (
            <Text variant="caption" color="info">
              {t('recipes.find.unknown', {count: item.unknown.length})}
            </Text>
          ) : null}
        </View>
      </Card>
    </View>
  );

  return (
    <Screen padded={false}>
      <View
        style={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
          gap: theme.spacing.md,
        }}>
        <AppBar
          title={t('recipes.find.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />

        <TextField
          label={t('recipes.find.servingsLabel')}
          value={servingsInput}
          onChangeText={setServingsInput}
          keyboardType="number-pad"
        />

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: theme.spacing.sm,
          }}>
          {BUCKETS.map(candidate => (
            <Chip
              key={candidate}
              label={`${t(BUCKET_LABEL_KEY[candidate])} (${counts[candidate]})`}
              selected={bucket === candidate}
              onPress={() => setBucket(candidate)}
            />
          ))}
        </View>

        {bucket !== 'ALMOST' && counts.ALMOST > 0 ? (
          <Button
            label={t('recipes.find.action.showAlmost')}
            variant="secondary"
            onPress={() => setBucket('ALMOST')}
          />
        ) : null}
      </View>

      <FlatList
        data={visible}
        keyExtractor={match => match.recipe.id}
        renderItem={renderMatch}
        contentContainerStyle={{
          gap: theme.spacing.md,
          paddingVertical: theme.spacing.md,
          flexGrow: visible.length === 0 ? 1 : undefined,
        }}
        ListEmptyComponent={
          <EmptyState
            title={t('recipes.find.empty.title')}
            description={t('recipes.find.empty.description')}
          />
        }
      />
    </Screen>
  );
}
