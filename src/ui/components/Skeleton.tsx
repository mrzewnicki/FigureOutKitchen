import React, {useEffect, useRef} from 'react';
import {Animated, StyleProp, View, ViewStyle} from 'react-native';

import {useTheme} from '../theme';

export interface SkeletonProps {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Zastępczy prostokąt na czas wczytywania. Pulsowanie jest delikatne —
 * animacja ma sygnalizować pracę, nie przyciągać wzroku (docs/07-ui-ux.md).
 */
export function Skeleton({
  width = '100%',
  height = 16,
  radius,
  style,
  testID,
}: SkeletonProps) {
  const theme = useTheme();
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.8,
          duration: theme.duration.slow,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.4,
          duration: theme.duration.slow,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();
    return () => animation.stop();
  }, [opacity, theme.duration.slow]);

  return (
    <Animated.View
      testID={testID}
      style={[
        {
          width,
          height,
          opacity,
          borderRadius: radius ?? theme.radius.sm,
          backgroundColor: theme.colors.surfaceVariant,
        },
        style,
      ]}
    />
  );
}

export interface SkeletonListProps {
  count?: number;
  testID?: string;
}

export function SkeletonList({count = 5, testID}: SkeletonListProps) {
  const theme = useTheme();

  return (
    <View style={{gap: theme.spacing.lg}} testID={testID}>
      {Array.from({length: count}, (_, index) => (
        <View key={index} style={{gap: theme.spacing.xs}}>
          <Skeleton width="60%" height={18} />
          <Skeleton width="35%" height={13} />
        </View>
      ))}
    </View>
  );
}
