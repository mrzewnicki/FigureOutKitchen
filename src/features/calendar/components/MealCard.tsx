import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {PlannedMeal} from '@/domain/types';
import {Badge, Card, Text} from '@/ui/components';
import type {CardStatus} from '@/ui/components';
import {useTheme} from '@/ui/theme';

export type MealAvailability = 'covered' | 'missing' | 'unknown' | undefined;

export interface MealCardProps {
  meal: PlannedMeal;
  slotName: string;
  summary: string;
  availability?: MealAvailability;
  onPress: () => void;
}

const STATUS_CARD: Record<
  Exclude<MealAvailability, undefined>,
  CardStatus
> = {
  covered: 'success',
  missing: 'danger',
  unknown: 'info',
};

const MEAL_STATUS_LABEL = {
  planned: 'calendar.status.planned',
  cooked: 'calendar.status.cooked',
  skipped: 'calendar.status.skipped',
} as const;

const AVAILABILITY_LABEL = {
  covered: 'calendar.meal.availability.covered',
  missing: 'calendar.meal.availability.missing',
  unknown: 'calendar.meal.availability.unknown',
} as const;

export function MealCard({
  meal,
  slotName,
  summary,
  availability,
  onPress,
}: MealCardProps) {
  const {t} = useTranslation();
  const theme = useTheme();

  const availabilityLabel = availability
    ? t(AVAILABILITY_LABEL[availability])
    : undefined;
  const entrySummary =
    summary.length > 0 ? summary : t('calendar.meal.emptyEntries');

  return (
    <Card
      onPress={onPress}
      status={availability ? STATUS_CARD[availability] : 'neutral'}
      accessibilityLabel={[slotName, entrySummary, availabilityLabel]
        .filter(Boolean)
        .join('. ')}>
      <View style={{gap: theme.spacing.xs}}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: theme.spacing.sm,
            alignItems: 'center',
          }}>
          <Text variant="bodyStrong">{slotName}</Text>
          {meal.status !== 'planned' ? (
            <Badge label={t(MEAL_STATUS_LABEL[meal.status])} />
          ) : null}
          {availability === 'missing' ? (
            <Badge label={t(AVAILABILITY_LABEL.missing)} tone="danger" />
          ) : null}
          {availability === 'unknown' ? (
            <Badge label={t(AVAILABILITY_LABEL.unknown)} tone="info" />
          ) : null}
        </View>
        <Text variant="caption" color="textSecondary">
          {entrySummary}
        </Text>
      </View>
    </Card>
  );
}
