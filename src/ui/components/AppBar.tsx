import React from 'react';
import {Pressable, View} from 'react-native';
import {ChevronLeft} from 'lucide-react-native';

import {minTouchSize, useTheme} from '../theme';
import {Text} from './Text';

export interface AppBarProps {
  title: string;
  onBack?: () => void;
  backAccessibilityLabel?: string;
  trailing?: React.ReactNode;
}

export function AppBar({
  title,
  onBack,
  backAccessibilityLabel,
  trailing,
}: AppBarProps) {
  const theme = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingBottom: theme.spacing.md,
      }}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={backAccessibilityLabel}
          hitSlop={theme.spacing.sm}
          style={{
            width: minTouchSize,
            height: minTouchSize,
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: -theme.spacing.md,
          }}>
          <ChevronLeft size={24} color={theme.colors.textPrimary} />
        </Pressable>
      ) : null}

      <View style={{flex: 1}}>
        <Text variant="title" numberOfLines={1}>
          {title}
        </Text>
      </View>

      {trailing}
    </View>
  );
}
