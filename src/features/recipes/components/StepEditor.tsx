import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {Equipment} from '@/domain/types';
import {Button, Card, Chip, Text, TextField} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {NoteFormValue, StepFormValue} from '../model/formState';
import {NoteListEditor} from './NoteListEditor';

export interface StepEditorProps {
  value: StepFormValue;
  number: number;
  equipment: readonly Equipment[];
  canMoveUp: boolean;
  canMoveDown: boolean;
  onChange: (patch: Partial<StepFormValue>) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

export function StepEditor({
  value,
  number,
  equipment,
  canMoveUp,
  canMoveDown,
  onChange,
  onMoveUp,
  onMoveDown,
  onRemove,
}: StepEditorProps) {
  const {t} = useTranslation();
  const theme = useTheme();

  const toggleEquipment = (id: string) =>
    onChange({
      equipmentIds: value.equipmentIds.includes(id)
        ? value.equipmentIds.filter(candidate => candidate !== id)
        : [...value.equipmentIds, id],
    });

  return (
    <Card>
      <View style={{gap: theme.spacing.md}}>
        <Text variant="subtitle">
          {t('recipes.form.stepItem.number', {number})}
        </Text>

        <TextField
          label={t('recipes.form.stepItem.description')}
          placeholder={t('recipes.form.stepItem.descriptionPlaceholder')}
          value={value.description}
          onChangeText={description => onChange({description})}
          multiline
        />

        <TextField
          label={t('recipes.form.stepItem.duration')}
          value={value.duration}
          onChangeText={duration => onChange({duration})}
          keyboardType="number-pad"
        />

        {equipment.length > 0 ? (
          <View style={{gap: theme.spacing.sm}}>
            <Text variant="caption" color="textSecondary">
              {t('recipes.form.stepItem.equipment')}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: theme.spacing.sm,
              }}>
              {equipment.map(item => (
                <Chip
                  key={item.id}
                  label={item.name}
                  selected={value.equipmentIds.includes(item.id)}
                  onPress={() => toggleEquipment(item.id)}
                />
              ))}
            </View>
          </View>
        ) : null}

        <NoteListEditor
          notes={value.notes}
          onChange={(notes: NoteFormValue[]) => onChange({notes})}
        />

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: theme.spacing.sm,
          }}>
          {canMoveUp ? (
            <Button
              label={t('recipes.form.action.moveUp')}
              variant="secondary"
              fullWidth={false}
              onPress={onMoveUp}
            />
          ) : null}
          {canMoveDown ? (
            <Button
              label={t('recipes.form.action.moveDown')}
              variant="secondary"
              fullWidth={false}
              onPress={onMoveDown}
            />
          ) : null}
          <Button
            label={t('recipes.form.action.remove')}
            variant="ghost"
            fullWidth={false}
            onPress={onRemove}
          />
        </View>
      </View>
    </Card>
  );
}
