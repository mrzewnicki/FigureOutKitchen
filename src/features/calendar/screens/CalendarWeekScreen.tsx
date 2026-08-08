import React from 'react';
import {useTranslation} from 'react-i18next';

import {AppBar, EmptyState, Screen} from '@/ui/components';

export function CalendarWeekScreen() {
  const {t} = useTranslation();

  return (
    <Screen>
      <AppBar title={t('calendar.week.title')} />
      <EmptyState
        title={t('calendar.week.empty.title')}
        description={t('calendar.week.empty.description')}
      />
    </Screen>
  );
}
