import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {matchByName} from '@/domain/search/matchName';

import {ListItem} from './ListItem';
import {Sheet} from './Sheet';
import {Text} from './Text';
import {TextField} from './TextField';

export interface OptionPickerOption<T extends string = string> {
  value: T;
  label: string;
  subtitle?: string;
  leading?: React.ReactNode;
}

export interface OptionPickerSheetProps<T extends string = string> {
  visible: boolean;
  title: string;
  options: readonly OptionPickerOption<T>[];
  selectedValue?: T;
  onSelect: (value: T) => void;
  onClose: () => void;
  /** Wyszukiwarka gdy opcji jest dużo (domyślnie od 9). */
  searchableFrom?: number;
  testID?: string;
}

const SEARCHABLE_FROM_DEFAULT = 9;

export function OptionPickerSheet<T extends string = string>({
  visible,
  title,
  options,
  selectedValue,
  onSelect,
  onClose,
  searchableFrom = SEARCHABLE_FROM_DEFAULT,
  testID,
}: OptionPickerSheetProps<T>) {
  const {t} = useTranslation();
  const [query, setQuery] = useState('');
  const showSearch = options.length >= searchableFrom;

  const results = useMemo(() => {
    if (!showSearch || query.trim().length === 0) {
      return options;
    }
    return matchByName(query, [...options], option => [
      option.label,
      option.subtitle ?? '',
    ]).map(match => match.item);
  }, [options, query, showSearch]);

  return (
    <Sheet
      visible={visible}
      title={title}
      onClose={() => {
        setQuery('');
        onClose();
      }}
      closeAccessibilityLabel={t('common.action.cancel')}
      testID={testID}>
      {showSearch ? (
        <TextField
          label={t('common.picker.search')}
          placeholder={t('common.picker.searchPlaceholder')}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />
      ) : null}

      {results.length === 0 ? (
        <Text variant="caption" color="textSecondary">
          {t('common.picker.noResults')}
        </Text>
      ) : (
        <View>
          {results.map(option => (
            <ListItem
              key={option.value}
              title={option.label}
              subtitle={option.subtitle}
              leading={option.leading}
              trailingText={
                option.value === selectedValue
                  ? t('common.picker.selected')
                  : undefined
              }
              onPress={() => {
                setQuery('');
                onSelect(option.value);
                onClose();
              }}
            />
          ))}
        </View>
      )}
    </Sheet>
  );
}
