import React from 'react';
import {View} from 'react-native';

import {Unit} from '@/domain/types';

import {useTheme} from '../theme';
import {Chip} from './Chip';
import {Text} from './Text';
import {TextField} from './TextField';

export interface QuantityInputProps {
  label: string;
  /** Ilość trzymamy jako tekst, żeby nie gubić przecinka w trakcie pisania. */
  amount: string;
  onAmountChange: (value: string) => void;
  unit: Unit;
  onUnitChange: (unit: Unit) => void;
  units: readonly Unit[];
  /** Etykieta jednostki pochodzi z i18n — komponent nie zna języka. */
  unitLabel: (unit: Unit) => string;
  unitsLabel: string;
  placeholder?: string;
  errorText?: string;
  helperText?: string;
  testID?: string;
}

export function QuantityInput({
  label,
  amount,
  onAmountChange,
  unit,
  onUnitChange,
  units,
  unitLabel,
  unitsLabel,
  placeholder,
  errorText,
  helperText,
  testID,
}: QuantityInputProps) {
  const theme = useTheme();

  return (
    <View style={{gap: theme.spacing.sm}} testID={testID}>
      <TextField
        label={label}
        value={amount}
        onChangeText={onAmountChange}
        keyboardType="decimal-pad"
        placeholder={placeholder}
        errorText={errorText}
        helperText={helperText}
      />

      <Text variant="caption" color="textSecondary">
        {unitsLabel}
      </Text>

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: theme.spacing.sm,
        }}>
        {units.map(available => (
          <Chip
            key={available}
            label={unitLabel(available)}
            selected={available === unit}
            onPress={() => onUnitChange(available)}
          />
        ))}
      </View>
    </View>
  );
}
