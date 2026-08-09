import React from 'react';
import {Pressable, View} from 'react-native';
import {ChevronLeft, ChevronRight} from 'lucide-react-native';

import {addDaysToIso, isValidIsoDate, toIsoDate} from '@/domain/date/isoDate';
import {IsoDate} from '@/domain/types';
import {formatIsoDate} from '@/features/shared/format/date';

import {minTouchSize, useTheme} from '../theme';
import {Button} from './Button';
import {Text} from './Text';

export interface DateStepperProps {
  label: string;
  value: string;
  onChange: (value: IsoDate) => void;
  prevAccessibilityLabel: string;
  nextAccessibilityLabel: string;
  todayLabel?: string;
  helperText?: string;
  testID?: string;
}

/**
 * Wybór dnia bez ręcznego wpisywania ISO — strzałki ±1 dzień i opcjonalnie „Dziś".
 */
export function DateStepper({
  label,
  value,
  onChange,
  prevAccessibilityLabel,
  nextAccessibilityLabel,
  todayLabel,
  helperText,
  testID,
}: DateStepperProps) {
  const theme = useTheme();
  const safeValue = isValidIsoDate(value) ? (value as IsoDate) : toIsoDate(new Date());

  const shift = (days: number) => {
    const next = addDaysToIso(safeValue, days);
    if (next) {
      onChange(next);
    }
  };

  return (
    <View style={{gap: theme.spacing.xs}} testID={testID}>
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
        }}>
        <Pressable
          onPress={() => shift(-1)}
          accessibilityRole="button"
          accessibilityLabel={prevAccessibilityLabel}
          style={{
            width: minTouchSize,
            height: minTouchSize,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <ChevronLeft size={24} color={theme.colors.textPrimary} />
        </Pressable>

        <Text variant="bodyStrong" align="center" style={{flex: 1}}>
          {formatIsoDate(safeValue)}
        </Text>

        <Pressable
          onPress={() => shift(1)}
          accessibilityRole="button"
          accessibilityLabel={nextAccessibilityLabel}
          style={{
            width: minTouchSize,
            height: minTouchSize,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <ChevronRight size={24} color={theme.colors.textPrimary} />
        </Pressable>
      </View>

      {todayLabel ? (
        <Button
          label={todayLabel}
          variant="ghost"
          fullWidth={false}
          onPress={() => onChange(toIsoDate(new Date()))}
        />
      ) : null}

      {helperText ? (
        <Text variant="caption" color="textSecondary">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}
