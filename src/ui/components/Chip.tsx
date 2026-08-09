import React from 'react';
import {Pressable} from 'react-native';

import {useTheme} from '../theme';
import {Text} from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  testID?: string;
}

export function Chip({label, selected = false, onPress, testID}: ChipProps) {
  const theme = useTheme();

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{selected}}
      style={{
        paddingVertical: theme.spacing.sm,
        paddingHorizontal: theme.spacing.md,
        borderRadius: theme.radius.pill,
        borderWidth: 1,
        borderColor: selected ? theme.colors.primary : theme.colors.outline,
        backgroundColor: selected
          ? theme.colors.primarySoft
          : theme.colors.surface,
        maxWidth: 280,
      }}>
      <Text
        variant="caption"
        color={selected ? 'primary' : 'textSecondary'}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}
