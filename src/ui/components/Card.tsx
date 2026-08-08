import React from 'react';
import {Pressable, StyleProp, View, ViewStyle} from 'react-native';

import {useTheme} from '../theme';

export type CardStatus = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  /** Znaczenie statusów jest globalne — patrz docs/07-ui-ux.md. */
  status?: CardStatus;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

export function Card({
  children,
  onPress,
  status = 'neutral',
  style,
  accessibilityLabel,
  testID,
}: CardProps) {
  const theme = useTheme();

  const statusBorder: Record<CardStatus, string> = {
    neutral: theme.colors.outline,
    success: theme.colors.success,
    warning: theme.colors.warning,
    danger: theme.colors.danger,
    info: theme.colors.info,
  };

  const containerStyle: StyleProp<ViewStyle> = [
    {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: statusBorder[status],
      padding: theme.spacing.lg,
    },
    style,
  ];

  if (!onPress) {
    return (
      <View testID={testID} style={containerStyle}>
        {children}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({pressed}) => [
        containerStyle,
        pressed && {backgroundColor: theme.colors.surfaceVariant},
      ]}>
      {children}
    </Pressable>
  );
}
