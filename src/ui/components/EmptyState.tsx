import React from 'react';
import {View} from 'react-native';

import {useTheme} from '../theme';
import {Button} from './Button';
import {Text} from './Text';

export interface EmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}

/**
 * Każda pusta lista musi coś podpowiadać — patrz docs/07-ui-ux.md.
 */
export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  testID,
}: EmptyStateProps) {
  const theme = useTheme();

  return (
    <View
      testID={testID}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.md,
        padding: theme.spacing.xl,
      }}>
      <Text variant="subtitle" align="center">
        {title}
      </Text>

      {description ? (
        <Text variant="body" color="textSecondary" align="center">
          {description}
        </Text>
      ) : null}

      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          fullWidth={false}
          style={{alignSelf: 'center'}}
        />
      ) : null}
    </View>
  );
}
