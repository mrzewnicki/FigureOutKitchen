import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {Product, Unit} from '@/domain/types';
import {ALL_UNITS} from '@/domain/units/constants';
import {UNIT_LABEL_KEY} from '@/features/shared/i18n/labels';
import {
  Badge,
  Button,
  Card,
  Chip,
  QuantityInput,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {IngredientFormValue} from '../model/formState';

export interface IngredientEditorProps {
  value: IngredientFormValue;
  product?: Product;
  onChange: (patch: Partial<IngredientFormValue>) => void;
  onPickProduct: () => void;
  onClearProduct: () => void;
  onRemove: () => void;
}

export function IngredientEditor({
  value,
  product,
  onChange,
  onPickProduct,
  onClearProduct,
  onRemove,
}: IngredientEditorProps) {
  const {t} = useTranslation();
  const theme = useTheme();

  return (
    <Card>
      <View style={{gap: theme.spacing.md}}>
        <View style={{gap: theme.spacing.xs}}>
          <Text variant="caption" color="textSecondary">
            {t('recipes.form.ingredient.product')}
          </Text>
          <Text variant="bodyStrong">
            {product?.name ?? t('recipes.form.ingredient.freeText')}
          </Text>
        </View>

        <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
          <Button
            label={t('recipes.form.ingredient.search')}
            variant="secondary"
            fullWidth={false}
            onPress={onPickProduct}
          />
          {value.productId !== undefined ? (
            <Button
              label={t('recipes.form.action.remove')}
              variant="ghost"
              fullWidth={false}
              accessibilityLabel={t('recipes.form.ingredient.freeText')}
              onPress={onClearProduct}
            />
          ) : null}
        </View>

        {value.productId === undefined ? (
          <TextField
            label={t('recipes.form.ingredient.freeText')}
            placeholder={t('recipes.form.ingredient.freeTextPlaceholder')}
            helperText={t('recipes.form.ingredient.freeTextHelper')}
            value={value.freeText}
            onChangeText={freeText => onChange({freeText})}
          />
        ) : null}

        <QuantityInput
          label={t('pantry.addItem.quantity.label')}
          placeholder={t('pantry.addItem.quantity.placeholder')}
          amount={value.amount}
          onAmountChange={amount => onChange({amount})}
          unit={value.unit}
          onUnitChange={(unit: Unit) => onChange({unit})}
          units={ALL_UNITS}
          unitLabel={unit => t(UNIT_LABEL_KEY[unit])}
          unitsLabel={t('pantry.addItem.quantity.unit')}
        />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
          }}>
          <Chip
            label={t('recipes.form.ingredient.optional')}
            selected={value.optional}
            onPress={() => onChange({optional: !value.optional})}
          />
          {value.optional ? (
            <Badge label={t('recipes.detail.optional')} tone="info" />
          ) : null}
        </View>

        <TextField
          label={t('recipes.form.ingredient.note')}
          value={value.note}
          onChangeText={note => onChange({note})}
        />

        <Button
          label={t('recipes.form.action.remove')}
          variant="ghost"
          fullWidth={false}
          onPress={onRemove}
        />
      </View>
    </Card>
  );
}
