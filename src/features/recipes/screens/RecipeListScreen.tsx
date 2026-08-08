import React from 'react';
import {useTranslation} from 'react-i18next';

import {AppBar, EmptyState, Screen} from '@/ui/components';

export function RecipeListScreen() {
  const {t} = useTranslation();

  return (
    <Screen>
      <AppBar title={t('recipes.list.title')} />
      <EmptyState
        title={t('recipes.list.empty.title')}
        description={t('recipes.list.empty.description')}
      />
    </Screen>
  );
}
