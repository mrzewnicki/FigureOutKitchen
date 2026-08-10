import React, {useState} from 'react';
import {
  StyleProp,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';

import {minTouchSize, useTheme} from '../theme';
import {Text} from './Text';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  /** When omitted or empty, no caption is rendered (use accessibilityLabel). */
  label?: string;
  errorText?: string;
  helperText?: string;
  style?: StyleProp<ViewStyle>;
}

export function TextField({
  label,
  errorText,
  helperText,
  style,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(errorText);
  const showLabel = Boolean(label);

  const borderColor = hasError
    ? theme.colors.danger
    : focused
    ? theme.colors.primary
    : theme.colors.outline;

  return (
    <View style={[{gap: theme.spacing.xs}, style]}>
      {showLabel ? (
        <Text variant="caption" color="textSecondary">
          {label}
        </Text>
      ) : null}

      <TextInput
        {...rest}
        accessibilityLabel={rest.accessibilityLabel ?? label}
        placeholderTextColor={theme.colors.textDisabled}
        onFocus={event => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={event => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={{
          minHeight: minTouchSize,
          paddingHorizontal: theme.spacing.md,
          borderWidth: 1,
          borderColor,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.surface,
          color: theme.colors.textPrimary,
          fontSize: theme.typography.body.fontSize,
        }}
      />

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
