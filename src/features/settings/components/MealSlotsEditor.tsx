import React, {useState} from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {
  addMealSlot,
  CUSTOM_MEAL_SLOT_KEY,
  MAX_MEAL_SLOTS,
  MEAL_SLOT_PRESET_KEYS,
  type MealSlotPresetKey,
  moveMealSlot,
  normalizeTimeOfDay,
  removeMealSlot,
  setMealSlotCount,
  shiftTimeOfDay,
} from '@/domain/settings/mealSlots';
import {MealSlotDefinition} from '@/domain/types';
import {
  Button,
  OptionPickerSheet,
  SelectField,
  Text,
  TextField,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

export interface MealSlotsEditorProps {
  slots: readonly MealSlotDefinition[];
  onChange: (slots: MealSlotDefinition[]) => void;
  /** Gdy sekcja ma już własny nagłówek (np. accordion). */
  showHeader?: boolean;
}

/**
 * Plan dnia w ustawieniach: ile posiłków dziennie, nazwy, opcjonalna godzina.
 * Zmiana nie rusza dokumentów `plannedMeals` — sloty poza zakresem to „poza planem".
 */
export function MealSlotsEditor({
  slots,
  onChange,
  showHeader = true,
}: MealSlotsEditorProps) {
  const {t} = useTranslation();
  const theme = useTheme();
  const [typePickerSlotIndex, setTypePickerSlotIndex] = useState<number | null>(
    null,
  );
  const typePickerSlot =
    typePickerSlotIndex === null
      ? undefined
      : slots.find(slot => slot.index === typePickerSlotIndex);

  const patch = (
    index: number,
    patchValue: Partial<
      Pick<MealSlotDefinition, 'nameKey' | 'customName' | 'timeOfDay'>
    >,
  ) => {
    onChange(
      slots.map(slot => {
        if (slot.index !== index) {
          return slot;
        }

        const nameKey = patchValue.nameKey ?? slot.nameKey;
        const timeOfDay =
          'timeOfDay' in patchValue
            ? normalizeTimeOfDay(patchValue.timeOfDay)
            : slot.timeOfDay;

        if (nameKey === CUSTOM_MEAL_SLOT_KEY) {
          return {
            index: slot.index,
            nameKey,
            customName: patchValue.customName ?? slot.customName ?? '',
            timeOfDay,
          };
        }

        return {
          index: slot.index,
          nameKey,
          timeOfDay,
        };
      }),
    );
  };

  return (
    <View style={{gap: theme.spacing.md}}>
      {showHeader ? (
        <>
          <Text variant="subtitle">{t('settings.slots.title')}</Text>
          <Text variant="caption" color="textSecondary">
            {t('settings.slots.hint')}
          </Text>
        </>
      ) : null}

      <View
        style={{
          gap: theme.spacing.sm,
          padding: theme.spacing.md,
          borderWidth: 1,
          borderColor: theme.colors.outline,
          borderRadius: theme.radius.md,
        }}>
        <Text variant="caption" color="textSecondary">
          {t('settings.slots.countLabel')}
        </Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
          }}>
          <Button
            label={t('settings.slots.action.decrease')}
            variant="secondary"
            fullWidth={false}
            disabled={slots.length <= 1}
            onPress={() => onChange(setMealSlotCount(slots, slots.length - 1))}
            style={{flex: 1}}
          />
          <Text variant="bodyStrong" align="center" style={{minWidth: 48}}>
            {t('settings.slots.countValue', {count: slots.length})}
          </Text>
          <Button
            label={t('settings.slots.action.increase')}
            variant="secondary"
            fullWidth={false}
            disabled={slots.length >= MAX_MEAL_SLOTS}
            onPress={() => onChange(setMealSlotCount(slots, slots.length + 1))}
            style={{flex: 1}}
          />
        </View>
        <Text variant="caption" color="textSecondary">
          {t('settings.slots.countHint', {max: MAX_MEAL_SLOTS})}
        </Text>
      </View>

      {slots.map((slot, position) => (
        <View
          key={`${slot.index}-${slot.nameKey}`}
          style={{
            gap: theme.spacing.sm,
            padding: theme.spacing.md,
            borderWidth: 1,
            borderColor: theme.colors.outline,
            borderRadius: theme.radius.md,
          }}>
          <Text variant="bodyStrong">
            {t('settings.slots.itemLabel', {number: position + 1})}
          </Text>

          <SelectField
            label={t('settings.slots.typeLabel')}
            value={t(slot.nameKey as MealSlotPresetKey)}
            placeholder={t('common.field.select')}
            onPress={() => setTypePickerSlotIndex(slot.index)}
          />

          {slot.nameKey === CUSTOM_MEAL_SLOT_KEY ? (
            <TextField
              label={t('settings.slots.customName')}
              value={slot.customName ?? ''}
              onChangeText={customName => patch(slot.index, {customName})}
              placeholder={t('settings.slots.customNamePlaceholder')}
            />
          ) : null}

          <View style={{gap: theme.spacing.xs}}>
            <Text variant="caption" color="textSecondary">
              {t('settings.slots.timeLabel')}
            </Text>
            {slot.timeOfDay ? (
              <View style={{gap: theme.spacing.sm}}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: theme.spacing.sm,
                  }}>
                  <Button
                    label={t('settings.slots.action.timeMinus')}
                    variant="secondary"
                    fullWidth={false}
                    onPress={() =>
                      patch(slot.index, {
                        timeOfDay: shiftTimeOfDay(slot.timeOfDay, -15),
                      })
                    }
                    style={{flex: 1}}
                  />
                  <Text variant="bodyStrong" align="center" style={{minWidth: 64}}>
                    {slot.timeOfDay}
                  </Text>
                  <Button
                    label={t('settings.slots.action.timePlus')}
                    variant="secondary"
                    fullWidth={false}
                    onPress={() =>
                      patch(slot.index, {
                        timeOfDay: shiftTimeOfDay(slot.timeOfDay, 15),
                      })
                    }
                    style={{flex: 1}}
                  />
                </View>
                <Button
                  label={t('settings.slots.action.clearTime')}
                  variant="ghost"
                  onPress={() => patch(slot.index, {timeOfDay: undefined})}
                />
              </View>
            ) : (
              <Button
                label={t('settings.slots.action.setTime')}
                variant="secondary"
                onPress={() => patch(slot.index, {timeOfDay: '12:00'})}
              />
            )}
            <Text variant="caption" color="textSecondary">
              {t('settings.slots.timeHint')}
            </Text>
          </View>

          <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
            <Button
              label={t('settings.slots.action.moveUp')}
              variant="secondary"
              fullWidth={false}
              disabled={position === 0}
              onPress={() => onChange(moveMealSlot(slots, position, position - 1))}
              style={{flex: 1}}
            />
            <Button
              label={t('settings.slots.action.moveDown')}
              variant="secondary"
              fullWidth={false}
              disabled={position === slots.length - 1}
              onPress={() => onChange(moveMealSlot(slots, position, position + 1))}
              style={{flex: 1}}
            />
          </View>

          <Button
            label={t('settings.slots.action.remove')}
            variant="ghost"
            disabled={slots.length <= 1}
            onPress={() => onChange(removeMealSlot(slots, slot.index))}
          />
        </View>
      ))}

      <Button
        label={t('settings.slots.action.add')}
        variant="secondary"
        disabled={slots.length >= MAX_MEAL_SLOTS}
        onPress={() => onChange(addMealSlot(slots))}
      />

      <OptionPickerSheet
        visible={typePickerSlotIndex !== null}
        title={t('settings.slots.typeLabel')}
        selectedValue={typePickerSlot?.nameKey as MealSlotPresetKey | undefined}
        options={MEAL_SLOT_PRESET_KEYS.map(key => ({
          value: key,
          label: t(key),
        }))}
        onSelect={value => {
          if (typePickerSlotIndex !== null) {
            patch(typePickerSlotIndex, {nameKey: value});
          }
          setTypePickerSlotIndex(null);
        }}
        onClose={() => setTypePickerSlotIndex(null)}
      />
    </View>
  );
}
