import React from 'react';
import {View} from 'react-native';

import {useTheme} from '../theme';
import {Text} from './Text';

export interface NutritionBarSegment {
  label: string;
  /** Udział w kaloriach, 0..100. */
  pct: number;
  inRange: boolean;
}

export interface NutritionBarProps {
  segments: readonly NutritionBarSegment[];
  /** Podpis pod paskiem, np. „Zbilansowany" albo informacja o pokryciu danych. */
  caption?: string;
  captionTone?: 'success' | 'warning' | 'danger' | 'textSecondary';
  testID?: string;
}

/**
 * Pasek udziału makroskładników w kaloriach. Segment poza zakresem reguł
 * użytkownika jest ostrzegawczy — kolor znaczy to samo, co wszędzie w aplikacji
 * (docs/07-ui-ux.md).
 */
export function NutritionBar({
  segments,
  caption,
  captionTone = 'textSecondary',
  testID,
}: NutritionBarProps) {
  const theme = useTheme();
  const total = segments.reduce((sum, segment) => sum + segment.pct, 0);

  return (
    <View style={{gap: theme.spacing.sm}} testID={testID}>
      <View
        style={{
          flexDirection: 'row',
          height: theme.spacing.md,
          borderRadius: theme.radius.pill,
          overflow: 'hidden',
          backgroundColor: theme.colors.surfaceVariant,
        }}>
        {total > 0
          ? segments.map(segment => (
              <View
                key={segment.label}
                style={{
                  flex: segment.pct,
                  backgroundColor: segment.inRange
                    ? theme.colors.success
                    : theme.colors.warning,
                  borderRightWidth: 1,
                  borderRightColor: theme.colors.surface,
                }}
              />
            ))
          : null}
      </View>

      <View style={{flexDirection: 'row', gap: theme.spacing.md}}>
        {segments.map(segment => (
          <Text
            key={segment.label}
            variant="caption"
            color={segment.inRange ? 'textSecondary' : 'warning'}>
            {segment.label}
          </Text>
        ))}
      </View>

      {caption ? (
        <Text variant="caption" color={captionTone}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}
