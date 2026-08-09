import React, {useState} from 'react';
import {Platform, Pressable, View} from 'react-native';
import {ChevronLeft, ChevronRight} from 'lucide-react-native';

import {
  addDaysToIso,
  isValidIsoDate,
  isoDateToLocalDate,
  toIsoDate,
} from '@/domain/date/isoDate';
import {IsoDate} from '@/domain/types';
import {formatIsoDate} from '@/features/shared/format/date';

import {minTouchSize, useTheme} from '../theme';
import {Button} from './Button';
import {
  type DateTimePickerEvent,
  NativeDatePicker,
} from './nativeDatePicker';
import {Text} from './Text';

export interface DateStepperProps {
  label: string;
  value: string;
  onChange: (value: IsoDate) => void;
  prevAccessibilityLabel: string;
  nextAccessibilityLabel: string;
  todayLabel?: string;
  helperText?: string;
  errorText?: string;
  testID?: string;
}

/**
 * Wybór dnia: strzałki ±1, tap na dacie otwiera kalendarz, opcjonalnie „Dziś".
 */
export function DateStepper({
  label,
  value,
  onChange,
  prevAccessibilityLabel,
  nextAccessibilityLabel,
  todayLabel,
  helperText,
  errorText,
  testID,
}: DateStepperProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const safeValue = isValidIsoDate(value)
    ? (value as IsoDate)
    : toIsoDate(new Date());
  const pickerDate = isoDateToLocalDate(safeValue) ?? new Date();

  const shift = (days: number) => {
    const next = addDaysToIso(safeValue, days);
    if (next) {
      onChange(next);
    }
  };

  const onPickerChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setOpen(false);
    }
    if (event.type === 'dismissed' || !selected) {
      return;
    }
    onChange(toIsoDate(selected));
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

        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={formatIsoDate(safeValue)}
          style={{
            flex: 1,
            minHeight: minTouchSize,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text variant="bodyStrong" align="center">
            {formatIsoDate(safeValue)}
          </Text>
        </Pressable>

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

      {errorText ? (
        <Text variant="caption" color="danger">
          {errorText}
        </Text>
      ) : helperText ? (
        <Text variant="caption" color="textSecondary">
          {helperText}
        </Text>
      ) : null}

      {open ? (
        <NativeDatePicker
          value={pickerDate}
          mode="date"
          display="default"
          onChange={onPickerChange}
        />
      ) : null}
    </View>
  );
}
