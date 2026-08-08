import React from 'react';
import {Pressable, View} from 'react-native';

import {minTouchSize, useTheme} from '../theme';
import {Text} from './Text';

export interface ListItemProps {
  title: string;
  subtitle?: string;
  trailingText?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

export function ListItem({
  title,
  subtitle,
  trailingText,
  leading,
  trailing,
  onPress,
  accessibilityLabel,
  testID,
}: ListItemProps) {
  const theme = useTheme();

  const content = (
    <View
      style={{
        minHeight: minTouchSize,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingVertical: theme.spacing.md,
        paddingHorizontal: theme.spacing.lg,
      }}>
      {leading}

      <View style={{flex: 1, gap: 2}}>
        <Text variant="body" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {trailingText ? (
        <Text variant="bodyStrong" color="textSecondary">
          {trailingText}
        </Text>
      ) : null}
      {trailing}
    </View>
  );

  if (!onPress) {
    return <View testID={testID}>{content}</View>;
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({pressed}) => [
        pressed && {backgroundColor: theme.colors.surfaceVariant},
      ]}>
      {content}
    </Pressable>
  );
}
