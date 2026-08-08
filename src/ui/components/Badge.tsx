import React from 'react';
import {View} from 'react-native';

import {useTheme} from '../theme';
import {Text} from './Text';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  testID?: string;
}

/**
 * Znacznik statusu. Znaczenie kolorów jest globalne (docs/07-ui-ux.md):
 * warning = kończy się termin, danger = po terminie, info = dane niepełne.
 */
export function Badge({label, tone = 'neutral', testID}: BadgeProps) {
  const theme = useTheme();

  const palette = {
    neutral: {
      background: theme.colors.surfaceVariant,
      text: 'textSecondary' as const,
    },
    success: {
      background: theme.colors.successSoft,
      text: 'success' as const,
    },
    warning: {
      background: theme.colors.warningSoft,
      text: 'warning' as const,
    },
    danger: {background: theme.colors.dangerSoft, text: 'danger' as const},
    info: {background: theme.colors.infoSoft, text: 'info' as const},
  }[tone];

  return (
    <View
      testID={testID}
      style={{
        alignSelf: 'flex-start',
        paddingVertical: 2,
        paddingHorizontal: theme.spacing.sm,
        borderRadius: theme.radius.pill,
        backgroundColor: palette.background,
      }}>
      <Text variant="caption" color={palette.text}>
        {label}
      </Text>
    </View>
  );
}
