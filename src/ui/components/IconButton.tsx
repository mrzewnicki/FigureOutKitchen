import React from 'react';
import {Pressable, StyleProp, ViewStyle} from 'react-native';
import type {LucideIcon} from 'lucide-react-native';

import {minTouchSize, useTheme} from '../theme';

export interface IconButtonProps {
  icon: LucideIcon;
  onPress: () => void;
  accessibilityLabel: string;
  disabled?: boolean;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function IconButton({
  icon: Icon,
  onPress,
  accessibilityLabel,
  disabled = false,
  size = 24,
  color,
  style,
  testID,
}: IconButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{disabled}}
      style={({pressed}) => [
        {
          width: minTouchSize,
          height: minTouchSize,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
        style,
      ]}>
      <Icon size={size} color={color ?? theme.colors.primary} />
    </Pressable>
  );
}
