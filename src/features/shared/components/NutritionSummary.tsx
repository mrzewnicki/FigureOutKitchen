import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import type {BalanceResult} from '@/domain/nutrition/balance';
import {NutritionFacts} from '@/domain/types';
import {formatAmount} from '@/features/shared/format/quantity';
import {NutritionBar, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

export interface NutritionSummaryProps {
  facts: NutritionFacts;
  balance: BalanceResult;
  /** Pokrycie danych 0..1 wraz z licznikami — brak danych trzeba pokazać wprost. */
  coverage?: {counted: number; total: number};
  title?: string;
}

const STATUS_LABEL_KEY = {
  balanced: 'nutrition.status.balanced',
  near: 'nutrition.status.near',
  unbalanced: 'nutrition.status.unbalanced',
  unknown: 'nutrition.status.unknown',
} as const;

const STATUS_TONE = {
  balanced: 'success',
  near: 'warning',
  unbalanced: 'danger',
  unknown: 'textSecondary',
} as const;

/**
 * Prezentacja kalkulacji: kalorie, makro w gramach i udział w kaloriach.
 * Zawsze pokazujemy pokrycie danych — wynik policzony z połowy składników
 * wygląda tak samo jak pełny, więc musi być podpisany (docs/07-ui-ux.md).
 */
export function NutritionSummary({
  facts,
  balance,
  coverage,
  title,
}: NutritionSummaryProps) {
  const {t} = useTranslation();
  const theme = useTheme();

  const kcal = balance.kcalForDisplay;
  const hasAnyValue =
    kcal !== undefined ||
    facts.protein !== undefined ||
    facts.fat !== undefined ||
    facts.carbs !== undefined;

  if (!hasAnyValue) {
    return (
      <Text variant="caption" color="info">
        {t('nutrition.noData')}
      </Text>
    );
  }

  return (
    <View style={{gap: theme.spacing.sm}}>
      {title ? <Text variant="subtitle">{title}</Text> : null}

      {kcal !== undefined ? (
        <Text variant="title">
          {t('nutrition.kcal', {value: formatAmount(kcal, 0)})}
        </Text>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: theme.spacing.md,
        }}>
        {facts.protein !== undefined ? (
          <Text variant="caption" color="textSecondary">
            {t('nutrition.protein', {value: formatAmount(facts.protein, 1)})}
          </Text>
        ) : null}
        {facts.fat !== undefined ? (
          <Text variant="caption" color="textSecondary">
            {t('nutrition.fat', {value: formatAmount(facts.fat, 1)})}
          </Text>
        ) : null}
        {facts.carbs !== undefined ? (
          <Text variant="caption" color="textSecondary">
            {t('nutrition.carbs', {value: formatAmount(facts.carbs, 1)})}
          </Text>
        ) : null}
        {facts.fiber !== undefined ? (
          <Text variant="caption" color="textSecondary">
            {t('nutrition.fiber', {value: formatAmount(facts.fiber, 1)})}
          </Text>
        ) : null}
        {facts.salt !== undefined ? (
          <Text variant="caption" color="textSecondary">
            {t('nutrition.salt', {value: formatAmount(facts.salt, 2)})}
          </Text>
        ) : null}
      </View>

      <NutritionBar
        segments={[
          {
            label: t('nutrition.macro.protein', {
              value: formatAmount(balance.perMacro.protein.pct, 0),
            }),
            pct: balance.perMacro.protein.pct,
            inRange: balance.perMacro.protein.inRange,
          },
          {
            label: t('nutrition.macro.carbs', {
              value: formatAmount(balance.perMacro.carbs.pct, 0),
            }),
            pct: balance.perMacro.carbs.pct,
            inRange: balance.perMacro.carbs.inRange,
          },
          {
            label: t('nutrition.macro.fat', {
              value: formatAmount(balance.perMacro.fat.pct, 0),
            }),
            pct: balance.perMacro.fat.pct,
            inRange: balance.perMacro.fat.inRange,
          },
        ]}
        caption={t(STATUS_LABEL_KEY[balance.status])}
        captionTone={STATUS_TONE[balance.status]}
      />

      {balance.hasKcalMismatch ? (
        <Text variant="caption" color="info">
          {t('nutrition.kcalMismatch')}
        </Text>
      ) : null}

      {coverage ? (
        <Text
          variant="caption"
          color={coverage.counted === coverage.total ? 'textSecondary' : 'info'}>
          {coverage.counted === coverage.total
            ? t('nutrition.coverageComplete')
            : t('nutrition.coverage', {
                counted: coverage.counted,
                total: coverage.total,
              })}
        </Text>
      ) : null}
    </View>
  );
}
