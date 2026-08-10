import React from 'react';
import {Pressable, StyleProp, View, ViewStyle} from 'react-native';
import {ChevronDown} from 'lucide-react-native';

import {minTouchSize, useTheme} from '../theme';
import {Text} from './Text';

export interface SelectFieldProps {
  label: string;
  value: string;
  placeholder?: string;
  onPress: () => void;
  helperText?: string;
  errorText?: string;
  disabled?: boolean;
  /** Ikona po lewej stronie wartości (np. kategoria produktu). */
  leading?: React.ReactNode;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Pole wyboru otwierające Sheet — wygląd jak TextField. */
export function SelectField({
  label,
  value,
  placeholder,
  onPress,
  helperText,
  errorText,
  disabled = false,
  leading,
  accessibilityLabel,
  style,
  testID,
}: SelectFieldProps) {
  const theme = useTheme();
  const hasError = Boolean(errorText);
  const display = value.trim().length > 0 ? value : placeholder ?? '';
  const empty = value.trim().length === 0;

  return (
    <View style={[{gap: theme.spacing.xs}, style]}>
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>

      <Pressable
        testID={testID}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? `${label}: ${display}`}
        accessibilityState={{disabled}}
        style={({pressed}) => ({
          minHeight: minTouchSize,
          paddingHorizontal: theme.spacing.md,
          borderWidth: 1,
          borderColor: hasError
            ? theme.colors.danger
            : pressed
              ? theme.colors.primary
              : theme.colors.outline,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.surface,
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
          opacity: disabled ? 0.5 : 1,
        })}>
        {leading}
        <Text
          variant="body"
          color={empty ? 'textDisabled' : 'textPrimary'}
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          style={{flex: 1}}>
          {display}
        </Text>
        <ChevronDown size={20} color={theme.colors.textSecondary} />
      </Pressable>

      {hasError ? (
        <Text variant="caption" color="danger">
          {errorText}
        </Text>
      ) : helperText ? (
        <Text variant="caption" color="textSecondary">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}
