import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  View,
  ViewStyle,
} from 'react-native';
import type {LucideIcon} from 'lucide-react-native';

import {minTouchSize, useTheme} from '../theme';
import {
  useClearSideRails,
  useSideActionRailInsets,
} from './SideActionRail';
import {Text} from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: LucideIcon;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  fullWidth = true,
  icon: Icon,
  accessibilityLabel,
  style,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const clearSideRails = useClearSideRails();
  const {buttonGutter} = useSideActionRailInsets();
  const isInactive = disabled || loading;
  const insetForRails = fullWidth && clearSideRails;

  const palette = {
    primary: {
      background: theme.colors.primary,
      pressed: theme.colors.primaryPressed,
      border: 'transparent',
      text: 'textOnPrimary' as const,
    },
    secondary: {
      background: theme.colors.surface,
      pressed: theme.colors.surfaceVariant,
      border: theme.colors.outline,
      text: 'textPrimary' as const,
    },
    ghost: {
      background: 'transparent',
      pressed: theme.colors.surfaceVariant,
      border: 'transparent',
      text: 'primary' as const,
    },
    danger: {
      background: theme.colors.danger,
      pressed: theme.colors.danger,
      border: 'transparent',
      text: 'textOnPrimary' as const,
    },
  }[variant];

  const textColor = theme.colors[palette.text];

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={isInactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{disabled: isInactive, busy: loading}}
      style={({pressed}) => [
        {
          minHeight: minTouchSize,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.sm,
          borderRadius: theme.radius.md,
          borderWidth: palette.border === 'transparent' ? 0 : 1,
          borderColor: palette.border,
          backgroundColor: pressed ? palette.pressed : palette.background,
          opacity: isInactive ? 0.5 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          ...(insetForRails ? {marginHorizontal: buttonGutter} : null),
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: theme.spacing.sm,
            alignSelf: 'stretch',
          }}>
          {Icon ? (
            <View style={{flexShrink: 0}}>
              <Icon size={20} color={textColor} />
            </View>
          ) : null}
          <Text
            variant="bodyStrong"
            color={palette.text}
            align="center"
            numberOfLines={2}
            maxFontSizeMultiplier={1.3}
            style={{flexShrink: 1, flexGrow: 1, minWidth: 0}}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
