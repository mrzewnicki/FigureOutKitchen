import React from 'react';
import {Modal, Pressable, ScrollView, View} from 'react-native';

import {minTouchSize, useTheme} from '../theme';
import {Text} from './Text';

export interface SheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  closeAccessibilityLabel: string;
  children: React.ReactNode;
  testID?: string;
}

/**
 * Arkusz od dołu ekranu dla krótkich wyborów (jednostka, kategoria, sprzęt).
 * Dłuższe formularze robimy pełnym ekranem w stosie nawigacji — w arkuszu
 * byłyby ciasne (docs/07-ui-ux.md).
 */
export function Sheet({
  visible,
  title,
  onClose,
  closeAccessibilityLabel,
  children,
  testID,
}: SheetProps) {
  const theme = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={closeAccessibilityLabel}
        style={{flex: 1, backgroundColor: theme.colors.overlay}}
      />

      <View
        testID={testID}
        style={{
          backgroundColor: theme.colors.surface,
          borderTopLeftRadius: theme.radius.lg,
          borderTopRightRadius: theme.radius.lg,
          paddingTop: theme.spacing.lg,
          paddingBottom: theme.spacing.xl,
          maxHeight: '80%',
        }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: theme.spacing.lg,
            gap: theme.spacing.md,
          }}>
          <View style={{flex: 1}}>
            <Text variant="subtitle">{title}</Text>
          </View>

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={closeAccessibilityLabel}
            style={{
              minWidth: minTouchSize,
              minHeight: minTouchSize,
              alignItems: 'flex-end',
              justifyContent: 'center',
            }}>
            <Text variant="bodyStrong" color="primary">
              {'\u2715'}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingTop: theme.spacing.md,
            gap: theme.spacing.md,
          }}
          keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}
