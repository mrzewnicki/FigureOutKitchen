import React from 'react';
import {useTranslation} from 'react-i18next';

import {AppBar, EmptyState, Screen} from '@/ui/components';

export function ShoppingListsScreen() {
  const {t} = useTranslation();

  return (
    <Screen>
      <AppBar title={t('shopping.lists.title')} />
      <EmptyState
        title={t('shopping.lists.empty.title')}
        description={t('shopping.lists.empty.description')}
      />
    </Screen>
  );
}
