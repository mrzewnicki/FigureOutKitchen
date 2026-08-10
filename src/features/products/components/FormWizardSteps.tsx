import React from 'react';
import {Pressable, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {ChipRow, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

export type FormWizardStepStatus = 'active' | 'filled' | 'empty';

export interface FormWizardStepItem {
  key: string;
  label: string;
  /** 1-based number shown in the marker. */
  number: number;
  status: FormWizardStepStatus;
  /** When false, empty/filled distinction is not emphasized (required step). */
  optional?: boolean;
}

export interface FormWizardStepsProps {
  steps: FormWizardStepItem[];
  onSelect: (index: number) => void;
  testID?: string;
}

/**
 * Czytelna etapizacja kreatora: numer + etykieta w jednym kafelku.
 * Status opcjonalnej sekcji widać po kolorze numeru (success = ma dane),
 * bez osobnych ikon Check między chipami.
 */
export function FormWizardSteps({
  steps,
  onSelect,
  testID,
}: FormWizardStepsProps) {
  const {t} = useTranslation();
  const theme = useTheme();
  const activeIndex = steps.findIndex(step => step.status === 'active');

  return (
    <ChipRow
      testID={testID}
      centerIndex={activeIndex >= 0 ? activeIndex : undefined}
      contentContainerStyle={{paddingVertical: theme.spacing.xs}}>
      {steps.map((step, index) => {
        const isActive = step.status === 'active';
        const showFilled = step.optional === true && step.status === 'filled';

        const markerBackground = isActive
          ? theme.colors.primary
          : showFilled
            ? theme.colors.success
            : theme.colors.surfaceVariant;
        const markerTextColor = isActive
          ? theme.colors.textOnPrimary
          : showFilled
            ? theme.colors.textOnPrimary
            : theme.colors.textSecondary;

        return (
          <Pressable
            key={step.key}
            onPress={() => onSelect(index)}
            accessibilityRole="button"
            accessibilityState={{selected: isActive}}
            accessibilityLabel={
              showFilled
                ? t('products.form.stepA11y.filled', {
                    label: step.label,
                    number: step.number,
                  })
                : t('products.form.stepA11y.default', {
                    label: step.label,
                    number: step.number,
                  })
            }
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.sm,
              paddingVertical: theme.spacing.sm,
              paddingHorizontal: theme.spacing.md,
              borderRadius: theme.radius.pill,
              borderWidth: 1,
              borderColor: isActive
                ? theme.colors.primary
                : showFilled
                  ? theme.colors.success
                  : theme.colors.outline,
              backgroundColor: isActive
                ? theme.colors.primarySoft
                : theme.colors.surface,
              maxWidth: 280,
            }}>
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: theme.radius.pill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: markerBackground,
              }}>
              <Text
                variant="caption"
                style={{
                  color: markerTextColor,
                  fontWeight: '700',
                  fontSize: 12,
                  lineHeight: 16,
                }}>
                {step.number}
              </Text>
            </View>
            <Text
              variant="caption"
              color={isActive ? 'primary' : 'textSecondary'}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}>
              {step.label}
            </Text>
          </Pressable>
        );
      })}
    </ChipRow>
  );
}
