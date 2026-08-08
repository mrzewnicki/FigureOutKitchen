import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {useAuthStore} from '@/features/auth/store/useAuthStore';
import {usePinGateStore} from '@/features/auth/store/usePinGateStore';
import {AppBar, Button, ListItem, Screen} from '@/ui/components';
import {useTheme} from '@/ui/theme';

export function MoreHomeScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const signOut = useAuthStore(state => state.signOut);
  const lock = usePinGateStore(state => state.lock);

  return (
    <Screen>
      <AppBar title={t('more.home.title')} />

      <View style={{flex: 1, gap: theme.spacing.md}}>
        <ListItem title={t('more.home.section.equipment')} />
        <ListItem title={t('more.home.section.calculators')} />
        <ListItem title={t('more.home.section.settings')} />

        <View style={{flex: 1}} />

        <Button
          label={t('auth.login.action.signOut')}
          variant="secondary"
          onPress={() => {
            void signOut();
            void lock();
          }}
        />
      </View>
    </Screen>
  );
}
