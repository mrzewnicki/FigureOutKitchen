import React from 'react';
import {Pressable, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {
  ProductFieldDiff,
  ProductFieldValue,
} from '@/domain/products/productFieldDiff';
import {Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {formatFieldValue} from '../model/ingredientScanPatch';

export interface FieldDiffRowProps {
  diff: ProductFieldDiff;
  /** true = użyj wartości z OCR; false = zachowaj obecną / pomiń. */
  useScanned: boolean;
  onChange: (useScanned: boolean) => void;
  fieldLabel: string;
}

export function FieldDiffRow({
  diff,
  useScanned,
  onChange,
  fieldLabel,
}: FieldDiffRowProps) {
  const {t} = useTranslation();
  const theme = useTheme();

  if (diff.status === 'new') {
    return (
      <View
        style={{
          gap: theme.spacing.sm,
          padding: theme.spacing.md,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.outline,
        }}>
        <Text variant="subtitle">{fieldLabel}</Text>
        <Text variant="body">{formatFieldValue(diff.newValue)}</Text>
        <OptionButton
          selected={useScanned}
          label={t('ai.ingredientOcr.action.addField')}
          onPress={() => onChange(true)}
        />
        <OptionButton
          selected={!useScanned}
          label={t('ai.ingredientOcr.action.skipField')}
          onPress={() => onChange(false)}
        />
      </View>
    );
  }

  return (
    <View
      style={{
        gap: theme.spacing.sm,
        padding: theme.spacing.md,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.outline,
      }}>
      <Text variant="subtitle">{fieldLabel}</Text>
      <OptionButton
        selected={!useScanned}
        label={t('ai.ingredientOcr.current')}
        value={diff.previousValue}
        onPress={() => onChange(false)}
      />
      <OptionButton
        selected={useScanned}
        label={t('ai.ingredientOcr.scanned')}
        value={diff.newValue}
        onPress={() => onChange(true)}
      />
    </View>
  );
}

function OptionButton({
  selected,
  label,
  value,
  onPress,
}: {
  selected: boolean;
  label: string;
  value?: ProductFieldValue;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{selected}}
      style={{
        padding: theme.spacing.sm,
        borderRadius: theme.radius.sm,
        borderWidth: 1,
        borderColor: selected ? theme.colors.primary : theme.colors.outline,
        backgroundColor: selected
          ? theme.colors.primarySoft
          : theme.colors.background,
        gap: theme.spacing.xs,
      }}>
      <Text variant="caption" color={selected ? 'primary' : 'textSecondary'}>
        {label}
      </Text>
      {value !== undefined ? (
        <Text variant="body">{formatFieldValue(value)}</Text>
      ) : null}
    </Pressable>
  );
}
