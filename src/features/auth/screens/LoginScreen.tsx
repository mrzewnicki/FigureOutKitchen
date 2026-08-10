import React, {useCallback, useState} from 'react';
import {Image, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {Button, Screen, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useAuthStore} from '../store/useAuthStore';

const appIcon = require('../../../assets/branding/app-icon.png');

export function LoginScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const error = useAuthStore(state => state.error);
  const signInWithGoogle = useAuthStore(state => state.signInWithGoogle);
  const signInAsDeveloper = useAuthStore(state => state.signInAsDeveloper);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleSignIn = useCallback(async () => {
    setIsSigningIn(true);
    await signInWithGoogle();
    setIsSigningIn(false);
  }, [signInWithGoogle]);

  return (
    <Screen scrollable>
      <View style={{flex: 1, justifyContent: 'center', gap: theme.spacing.lg}}>
        <Image
          source={appIcon}
          accessibilityLabel={t('auth.login.logoLabel')}
          style={{
            width: 112,
            height: 112,
            borderRadius: theme.radius.lg,
            alignSelf: 'center',
          }}
        />
        <Text variant="display">{t('auth.login.title')}</Text>
        <Text variant="body" color="textSecondary">
          {t('auth.login.description')}
        </Text>

        <Button
          label={t('auth.login.action.google')}
          loading={isSigningIn}
          onPress={() => {
            void handleSignIn();
          }}
        />

        {error ? (
          <Text variant="body" color="danger">
            {t(
              error === 'cancelled'
                ? 'auth.login.error.cancelled'
                : 'auth.login.error.generic',
            )}
          </Text>
        ) : null}

        {__DEV__ ? (
          <Button
            label={t('auth.login.devBypass')}
            variant="secondary"
            onPress={signInAsDeveloper}
            testID="dev-sign-in"
          />
        ) : null}
      </View>
    </Screen>
  );
}
