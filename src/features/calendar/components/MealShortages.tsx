import React, {useMemo} from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {ForecastResult} from '@/domain/forecast/forecast';
import {Id} from '@/domain/types';
import {formatQuantity} from '@/features/shared/format/quantity';
import {UNIT_LABEL_KEY} from '@/features/shared/i18n/labels';
import {Button, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

export interface MealShortagesProps {
  result: ForecastResult;
  mealId?: Id;
  onToShopping?: () => void;
}

/** Lista braków z ilościami — docs/06-features/05-calendar.md. */
export function MealShortages({
  result,
  mealId,
  onToShopping,
}: MealShortagesProps) {
  const {t} = useTranslation();
  const theme = useTheme();

  const lines = useMemo(() => {
    const rows: {key: string; name: string; quantity: string}[] = [];

    for (const shortage of result.shortages.values()) {
      const parts = mealId
        ? shortage.perMeal.filter(part => part.mealId === mealId)
        : shortage.perMeal;

      if (parts.length === 0) {
        continue;
      }

      const amount = parts.reduce((sum, part) => sum + part.short.amount, 0);
      const unit = parts[0]?.short.unit ?? shortage.total.unit;
      rows.push({
        key: shortage.productId,
        name: shortage.productName ?? shortage.productId,
        quantity: formatQuantity({amount, unit}, t(UNIT_LABEL_KEY[unit])),
      });
    }

    return rows;
  }, [mealId, result.shortages, t]);

  if (lines.length === 0) {
    return null;
  }

  return (
    <View style={{gap: theme.spacing.sm}}>
      <Text variant="subtitle">
        {mealId
          ? t('calendar.meal.shortagesTitle')
          : t('calendar.day.shortagesTitle')}
      </Text>
      {lines.map(line => (
        <Text key={line.key} variant="caption" color="danger">
          {t('calendar.day.shortageLine', {
            name: line.name,
            quantity: line.quantity,
          })}
        </Text>
      ))}
      {onToShopping ? (
        <Button
          label={
            mealId
              ? t('calendar.meal.action.toShopping')
              : t('calendar.day.action.toShopping')
          }
          onPress={onToShopping}
        />
      ) : null}
    </View>
  );
}
