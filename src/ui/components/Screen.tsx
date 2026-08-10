import React from 'react';
import {ScrollView, StyleProp, View, ViewStyle} from 'react-native';
import {Edge, SafeAreaView} from 'react-native-safe-area-context';

import {useTheme} from '../theme';
import {ScreenEdgeInsetProvider} from './SideActionRail';

export interface ScreenProps {
  children: React.ReactNode;
  /** Włącza przewijanie zawartości. Dla ekranów z listą zostaw wyłączone. */
  scrollable?: boolean;
  padded?: boolean;
  edges?: readonly Edge[];
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Screen({
  children,
  scrollable = false,
  padded = true,
  edges = ['top', 'bottom'],
  style,
  testID,
}: ScreenProps) {
  const theme = useTheme();
  const edgeInset = padded ? theme.spacing.lg : 0;

  const contentStyle: StyleProp<ViewStyle> = [
    {flex: 1, padding: padded ? theme.spacing.lg : 0},
    style,
  ];

  const body = scrollable ? (
    <ScrollView
      contentContainerStyle={{
        flexGrow: 1,
        padding: padded ? theme.spacing.lg : 0,
      }}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={contentStyle}>{children}</View>
  );

  return (
    <SafeAreaView
      testID={testID}
      edges={edges}
      style={{flex: 1, backgroundColor: theme.colors.background}}>
      <ScreenEdgeInsetProvider inset={edgeInset}>
        {body}
      </ScreenEdgeInsetProvider>
    </SafeAreaView>
  );
}
