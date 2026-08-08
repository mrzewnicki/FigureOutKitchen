import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {Button, Card, Screen, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useAuthStore} from '../store/useAuthStore';

export function LoginScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const isBackendConfigured = useAuthStore(state => state.isBackendConfigured);
  const signInWithGoogle = useAuthStore(state => state.signInWithGoogle);
  const signInAsDeveloper = useAuthStore(state => state.signInAsDeveloper);

  return (
    <Screen scrollable>
      <View style={{flex: 1, justifyContent: 'center', gap: theme.spacing.lg}}>
        <Text variant="display">{t('auth.login.title')}</Text>
        <Text variant="body" color="textSecondary">
          {t('auth.login.description')}
        </Text>

        {isBackendConfigured ? (
          <Button
            label={t('auth.login.action.google')}
            onPress={() => {
              void signInWithGoogle();
            }}
          />
        ) : (
          <Card status="info">
            <View style={{gap: theme.spacing.sm}}>
              <Text variant="subtitle">{t('auth.login.pending.title')}</Text>
              <Text variant="body" color="textSecondary">
                {t('auth.login.pending.description')}
              </Text>
            </View>
          </Card>
        )}

        {__DEV__ && !isBackendConfigured ? (
          <Button
            label="Kontynuuj w trybie deweloperskim"
            variant="secondary"
            onPress={signInAsDeveloper}
            testID="dev-sign-in"
          />
        ) : null}
      </View>
    </Screen>
  );
}
