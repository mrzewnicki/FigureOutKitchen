import React, {useMemo, useState} from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {matchByName} from '@/domain/search/matchName';
import {Id, Product} from '@/domain/types';
import {CATEGORY_ICON} from '@/features/shared/i18n/categoryIcons';
import {CATEGORY_LABEL_KEY} from '@/features/shared/i18n/labels';
import {ListItem, Sheet, Text, TextField} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useProductsStore} from '../store/useProductsStore';

export interface ProductPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (product: Product) => void;
  title: string;
  /** Produkty już wybrane w innym miejscu formularza. */
  excludeIds?: readonly Id[];
}

/**
 * Wybór produktu z katalogu. Archiwalnych nie proponujemy — użytkownik
 * zarchiwizował je właśnie po to, żeby nie wchodziły w drogę.
 */
export function ProductPickerSheet({
  visible,
  onClose,
  onSelect,
  title,
  excludeIds,
}: ProductPickerSheetProps) {
  const {t} = useTranslation();
  const theme = useTheme();
  const [query, setQuery] = useState('');

  const products = useProductsStore(state => state.products);

  const results = useMemo(() => {
    const excluded = new Set(excludeIds ?? []);
    const base = products.filter(
      product => !product.isArchived && !excluded.has(product.id),
    );

    if (query.trim().length === 0) {
      return base.slice(0, 30);
    }

    return matchByName(query, base, product => [
      product.name,
      ...product.aliases,
    ])
      .map(match => match.item)
      .slice(0, 30);
  }, [excludeIds, products, query]);

  return (
    <Sheet
      visible={visible}
      title={title}
      onClose={onClose}
      closeAccessibilityLabel={t('common.action.cancel')}>
      <TextField
        label={t('products.list.search.label')}
        placeholder={t('products.list.search.placeholder')}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />

      {results.length === 0 ? (
        <Text variant="caption" color="textSecondary">
          {t('products.picker.noResults')}
        </Text>
      ) : (
        <View>
          {results.map(product => {
            const CategoryIcon = CATEGORY_ICON[product.category];
            return (
              <ListItem
                key={product.id}
                title={product.name}
                subtitle={[product.brand, t(CATEGORY_LABEL_KEY[product.category])]
                  .filter(Boolean)
                  .join(' · ')}
                leading={
                  <CategoryIcon size={22} color={theme.colors.primary} />
                }
                onPress={() => {
                  onSelect(product);
                  onClose();
                }}
              />
            );
          })}
        </View>
      )}
    </Sheet>
  );
}
