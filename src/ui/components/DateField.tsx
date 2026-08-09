import React, {useState} from 'react';
import {Platform, Pressable, View} from 'react-native';
import {CalendarDays} from 'lucide-react-native';
import {useTranslation} from 'react-i18next';

import {
  isValidIsoDate,
  isoDateToLocalDate,
  toIsoDate,
} from '@/domain/date/isoDate';
import {IsoDate} from '@/domain/types';
import {formatIsoDate} from '@/features/shared/format/date';

import {minTouchSize, useTheme} from '../theme';
import {ChipRow} from './ChipRow';
import {Chip} from './Chip';
import {
  type DateTimePickerEvent,
  NativeDatePicker,
} from './nativeDatePicker';
import {Text} from './Text';

export interface DateFieldShortcut {
  label: string;
  value: IsoDate | undefined;
}

export interface DateFieldProps {
  label: string;
  /** Puste / undefined = brak daty (pole opcjonalne). */
  value?: string;
  onChange: (value: IsoDate | undefined) => void;
  helperText?: string;
  errorText?: string;
  /** Skróty pod polem (np. +3 dni, wyczyść). */
  shortcuts?: readonly DateFieldShortcut[];
  minimumDate?: Date;
  maximumDate?: Date;
  testID?: string;
}

/**
 * Wybór dnia przez natywny date picker. Wartość kanoniczna to IsoDate
 * (YYYY-MM-DD); użytkownik widzi DD.MM.RRRR (docs/09).
 */
export function DateField({
  label,
  value,
  onChange,
  helperText,
  errorText,
  shortcuts,
  minimumDate,
  maximumDate,
  testID,
}: DateFieldProps) {
  const {t} = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  const hasValue = Boolean(value && isValidIsoDate(value));
  const display = hasValue
    ? formatIsoDate(value as IsoDate)
    : t('common.date.placeholder');
  const pickerDate =
    (hasValue ? isoDateToLocalDate(value as IsoDate) : undefined) ??
    new Date();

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

      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${display}`}
        style={({pressed}) => ({
          minHeight: minTouchSize,
          paddingHorizontal: theme.spacing.md,
          borderWidth: 1,
          borderColor: errorText
            ? theme.colors.danger
            : pressed
              ? theme.colors.primary
              : theme.colors.outline,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.surface,
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
        })}>
        <CalendarDays size={20} color={theme.colors.textSecondary} />
        <Text
          variant="body"
          color={hasValue ? 'textPrimary' : 'textDisabled'}
          numberOfLines={1}
          style={{flex: 1}}>
          {display}
        </Text>
      </Pressable>

      <Text variant="caption" color="textSecondary">
        {t('common.date.formatHint')}
        {helperText ? ` · ${helperText}` : ''}
      </Text>

      {errorText ? (
        <Text variant="caption" color="danger">
          {errorText}
        </Text>
      ) : null}

      {shortcuts && shortcuts.length > 0 ? (
        <ChipRow contentContainerStyle={{paddingVertical: theme.spacing.xs}}>
          {shortcuts.map(shortcut => (
            <Chip
              key={shortcut.label}
              label={shortcut.label}
              onPress={() => onChange(shortcut.value)}
            />
          ))}
        </ChipRow>
      ) : null}

      {open ? (
        <NativeDatePicker
          value={pickerDate}
          mode="date"
          display="default"
          onChange={onPickerChange}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
        />
      ) : null}
    </View>
  );
}
