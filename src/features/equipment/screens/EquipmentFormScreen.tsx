import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {normalize} from '@/domain/search/normalize';
import {
  EquipmentCategory,
  EquipmentDraft,
  EQUIPMENT_CATEGORIES,
} from '@/domain/types';
import {EQUIPMENT_CATEGORY_LABEL_KEY} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Button,
  Chip,
  ChipRow,
  OptionPickerSheet,
  Screen,
  SelectField,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useEquipmentStore} from '../store/useEquipmentStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function EquipmentFormScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.equipmentForm>>();
  const equipmentId = route.params?.equipmentId;

  const equipment = useEquipmentStore(state => state.equipment);
  const create = useEquipmentStore(state => state.create);
  const update = useEquipmentStore(state => state.update);
  const remove = useEquipmentStore(state => state.remove);

  const existing = useMemo(
    () => equipment.find(candidate => candidate.id === equipmentId),
    [equipment, equipmentId],
  );

  const [name, setName] = useState(existing?.name ?? '');
  const [category, setCategory] = useState<EquipmentCategory>(
    existing?.category ?? 'other',
  );
  const [note, setNote] = useState(existing?.note ?? '');
  const [isAvailable, setIsAvailable] = useState(existing?.isAvailable ?? true);
  const [nameError, setNameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);

  const save = async () => {
    const trimmed = name.trim();
    setNameError(undefined);
    setFormError(undefined);

    if (trimmed.length === 0) {
      setNameError(t('equipment.form.error.name'));
      return;
    }

    const normalized = normalize(trimmed);
    const duplicate = equipment.some(
      candidate =>
        candidate.id !== equipmentId && candidate.nameNormalized === normalized,
    );
    if (duplicate) {
      setNameError(t('equipment.form.error.duplicate'));
      return;
    }

    const draft: EquipmentDraft = {
      name: trimmed,
      category,
      note: note.trim().length > 0 ? note.trim() : undefined,
      isAvailable,
    };

    setIsSaving(true);
    const saved = existing
      ? await update(existing.id, draft)
      : (await create(draft)) !== undefined;
    setIsSaving(false);

    if (!saved) {
      setFormError(t('equipment.form.error.save'));
      return;
    }

    navigation.goBack();
  };

  const deleteEquipment = async () => {
    if (!existing) {
      return;
    }
    const done = await remove(existing.id);
    if (!done) {
      setFormError(t('equipment.form.error.save'));
      return;
    }
    navigation.goBack();
  };

  return (
    <Screen scrollable>
      <AppBar
        title={
          existing ? t('equipment.form.editTitle') : t('equipment.form.addTitle')
        }
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <TextField
          label={t('equipment.form.name.label')}
          placeholder={t('equipment.form.name.placeholder')}
          value={name}
          onChangeText={setName}
          errorText={nameError}
        />

        <SelectField
          label={t('equipment.form.category.label')}
          value={t(EQUIPMENT_CATEGORY_LABEL_KEY[category])}
          placeholder={t('common.field.select')}
          onPress={() => setCategoryPickerOpen(true)}
        />

        <TextField
          label={t('equipment.form.note.label')}
          placeholder={t('equipment.form.note.placeholder')}
          value={note}
          onChangeText={setNote}
        />

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="caption" color="textSecondary">
            {t('equipment.form.available.label')}
          </Text>
          <ChipRow contentContainerStyle={{paddingVertical: theme.spacing.xs}}>
            <Chip
              label={t('equipment.availability.available')}
              selected={isAvailable}
              onPress={() => setIsAvailable(true)}
            />
            <Chip
              label={t('equipment.availability.unavailable')}
              selected={!isAvailable}
              onPress={() => setIsAvailable(false)}
            />
          </ChipRow>
          <Text variant="caption" color="textSecondary">
            {t('equipment.form.available.helper')}
          </Text>
        </View>

        {formError ? (
          <Text variant="caption" color="danger">
            {formError}
          </Text>
        ) : null}

        <Button
          label={t('common.action.save')}
          onPress={() => void save()}
          loading={isSaving}
        />

        {existing ? (
          <View style={{gap: theme.spacing.sm}}>
            <Button
              label={t('equipment.form.action.delete')}
              variant="danger"
              onPress={() => void deleteEquipment()}
            />
            <Text variant="caption" color="textSecondary">
              {t('equipment.form.deleteHint')}
            </Text>
          </View>
        ) : null}
      </View>

      <OptionPickerSheet
        visible={categoryPickerOpen}
        title={t('equipment.form.category.label')}
        selectedValue={category}
        options={EQUIPMENT_CATEGORIES.map(candidate => ({
          value: candidate,
          label: t(EQUIPMENT_CATEGORY_LABEL_KEY[candidate]),
        }))}
        onSelect={value => setCategory(value as EquipmentCategory)}
        onClose={() => setCategoryPickerOpen(false)}
      />
    </Screen>
  );
}
