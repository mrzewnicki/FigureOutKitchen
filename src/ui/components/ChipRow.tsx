import React from 'react';
import {ScrollView, StyleProp, ViewStyle} from 'react-native';

import {useTheme} from '../theme';

export interface ChipRowProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Poziomy rząd chipów — nigdy nie owijamy, tylko scroll. */
export function ChipRow({
  children,
  style,
  contentContainerStyle,
  testID,
}: ChipRowProps) {
  const theme = useTheme();

  return (
    <ScrollView
      testID={testID}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
          paddingVertical: theme.spacing.md,
        },
        contentContainerStyle,
      ]}>
      {children}
    </ScrollView>
  );
}
