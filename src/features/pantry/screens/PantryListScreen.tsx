import React from 'react';
import {useTranslation} from 'react-i18next';

import {AppBar, EmptyState, Screen} from '@/ui/components';

export function PantryListScreen() {
  const {t} = useTranslation();

  return (
    <Screen>
      <AppBar title={t('pantry.list.title')} />
      <EmptyState
        title={t('pantry.list.empty.title')}
        description={t('pantry.list.empty.description')}
      />
    </Screen>
  );
}
