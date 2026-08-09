import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {NOTE_KINDS} from '@/domain/types';
import {NOTE_KIND_LABEL_KEY} from '@/features/shared/i18n/labels';
import {Button, Chip, Text, TextField} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {newNote, NoteFormValue} from '../model/formState';

export interface NoteListEditorProps {
  notes: readonly NoteFormValue[];
  onChange: (notes: NoteFormValue[]) => void;
}

/**
 * Notatki typu porada / podpowiedź / ostrzeżenie. Rodzaj jest znaczący — tryb
 * gotowania wyróżnia ostrzeżenia (docs/06-features/03-recipes.md).
 */
export function NoteListEditor({notes, onChange}: NoteListEditorProps) {
  const {t} = useTranslation();
  const theme = useTheme();

  const update = (id: string, patch: Partial<NoteFormValue>) =>
    onChange(notes.map(note => (note.id === id ? {...note, ...patch} : note)));

  return (
    <View style={{gap: theme.spacing.md}}>
      {notes.length === 0 ? (
        <Text variant="caption" color="textSecondary">
          {t('recipes.form.note.empty')}
        </Text>
      ) : null}

      {notes.map(note => (
        <View key={note.id} style={{gap: theme.spacing.sm}}>
          <TextField
            label={t('recipes.form.note.text')}
            placeholder={t('recipes.form.note.textPlaceholder')}
            value={note.text}
            onChangeText={text => update(note.id, {text})}
            multiline
          />

          <Text variant="caption" color="textSecondary">
            {t('recipes.form.note.kind')}
          </Text>
          <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
            {NOTE_KINDS.map(kind => (
              <Chip
                key={kind}
                label={t(NOTE_KIND_LABEL_KEY[kind])}
                selected={note.kind === kind}
                onPress={() => update(note.id, {kind})}
              />
            ))}
          </View>

          <Button
            label={t('recipes.form.action.remove')}
            variant="ghost"
            fullWidth={false}
            onPress={() => onChange(notes.filter(item => item.id !== note.id))}
          />
        </View>
      ))}

      <Button
        label={t('recipes.form.action.addNote')}
        variant="secondary"
        onPress={() => onChange([...notes, newNote()])}
      />
    </View>
  );
}
