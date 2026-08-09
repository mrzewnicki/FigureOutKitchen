import React from 'react';
import {Modal, View} from 'react-native';

import {useTheme} from '../theme';
import {Button} from './Button';
import {Text} from './Text';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Dla usuwania podświetlamy tytuł na danger. */
  tone?: 'primary' | 'danger';
  loading?: boolean;
  testID?: string;
}

/** Prosty dialog potwierdzenia — docs/07-ui-ux.md. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  tone = 'primary',
  loading = false,
  testID,
}: ConfirmDialogProps) {
  const theme = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent>
      <View
        testID={testID}
        style={{
          flex: 1,
          backgroundColor: theme.colors.overlay,
          justifyContent: 'center',
          padding: theme.spacing.xl,
        }}>
        <View
          style={{
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.lg,
            padding: theme.spacing.lg,
            gap: theme.spacing.md,
          }}>
          <Text variant="subtitle" color={tone === 'danger' ? 'danger' : 'textPrimary'}>
            {title}
          </Text>
          <Text variant="body" color="textSecondary">
            {message}
          </Text>
          <View style={{gap: theme.spacing.sm, marginTop: theme.spacing.sm}}>
            <Button
              label={confirmLabel}
              loading={loading}
              onPress={onConfirm}
            />
            <Button
              label={cancelLabel}
              variant="ghost"
              disabled={loading}
              onPress={onCancel}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
