import React, {useEffect, useState} from 'react';
import {Pressable, View} from 'react-native';
import {ChevronDown} from 'lucide-react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import {duration, minTouchSize, useTheme} from '../theme';
import {Text} from './Text';

export interface ExpandableSectionProps {
  title: string;
  /** Krótki opis widoczny tylko po rozwinięciu. */
  description?: string;
  /** Domyślnie zwinięte — ustawienia mają być krótkie na starcie. */
  initiallyExpanded?: boolean;
  children: React.ReactNode;
  testID?: string;
}

/** Rozwijana sekcja formularza — docs/07-ui-ux.md: animacja 200 ms ease-out. */
export function ExpandableSection({
  title,
  description,
  initiallyExpanded = false,
  children,
  testID,
}: ExpandableSectionProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [contentHeight, setContentHeight] = useState(0);

  const progress = useSharedValue(initiallyExpanded ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(expanded ? 1 : 0, {
      duration: reduceMotion ? 0 : duration.base,
      easing: Easing.out(Easing.cubic),
    });
  }, [expanded, progress, reduceMotion]);

  const bodyStyle = useAnimatedStyle(() => {
    // Przed pierwszym pomiarem trzymamy treść niewidoczną, ale z naturalną
    // wysokością — inaczej onLayout nie dostanie pełnego rozmiaru.
    if (contentHeight === 0) {
      return {opacity: 0};
    }

    return {
      height: progress.value * contentHeight,
      opacity: interpolate(progress.value, [0, 0.45, 1], [0, 0.55, 1]),
      overflow: 'hidden' as const,
    };
  }, [contentHeight]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: `${interpolate(progress.value, [0, 1], [0, 180])}deg`,
      },
    ],
  }));

  return (
    <View
      testID={testID}
      style={{
        borderWidth: 1,
        borderColor: theme.colors.outline,
        borderRadius: theme.radius.md,
        overflow: 'hidden',
        backgroundColor: theme.colors.surface,
      }}>
      <Pressable
        onPress={() => setExpanded(current => !current)}
        accessibilityRole="button"
        accessibilityState={{expanded}}
        accessibilityLabel={title}
        style={{
          minHeight: minTouchSize,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
        }}>
        <Text variant="subtitle" style={{flex: 1}}>
          {title}
        </Text>
        <Animated.View style={chevronStyle}>
          <ChevronDown size={22} color={theme.colors.textSecondary} />
        </Animated.View>
      </Pressable>

      <Animated.View style={bodyStyle}>
        <View
          onLayout={event => {
            const next = Math.ceil(event.nativeEvent.layout.height);
            if (next > 0 && next !== contentHeight) {
              setContentHeight(next);
            }
          }}
          style={{
            paddingHorizontal: theme.spacing.md,
            paddingBottom: theme.spacing.md,
            gap: theme.spacing.md,
            borderTopWidth: 1,
            borderTopColor: theme.colors.outline,
          }}>
          {description ? (
            <Text
              variant="caption"
              color="textSecondary"
              style={{paddingTop: theme.spacing.sm}}>
              {description}
            </Text>
          ) : null}
          {children}
        </View>
      </Animated.View>
    </View>
  );
}
