import React, {useCallback, useEffect, useState} from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {PIN_LENGTH} from '@/domain/auth/pinPolicy';
import {Button, Screen, Text, TextField} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {usePinGateStore} from '../store/usePinGateStore';

export function PinGateScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const submitPin = usePinGateStore(state => state.submitPin);

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [helper, setHelper] = useState<string | undefined>();
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);

  const isLocked = lockedUntil !== null && lockedUntil > now;
  const lockSecondsLeft = isLocked
    ? Math.ceil((lockedUntil - now) / 1000)
    : 0;

  useEffect(() => {
    if (!isLocked) {
      return;
    }
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isLocked]);

  const handleSubmit = useCallback(async () => {
    setBusy(true);
    const result = await submitPin(pin);
    setBusy(false);

    switch (result.status) {
      case 'unlocked':
        setPin('');
        setError(undefined);
        setHelper(undefined);
        setLockedUntil(null);
        break;
      case 'invalidFormat':
        setError(t('auth.pin.error.tooShort'));
        setHelper(undefined);
        break;
      case 'wrongPin':
        setPin('');
        setError(t('auth.pin.error.invalid'));
        setHelper(t('auth.pin.attemptsLeft', {count: result.attemptsLeft}));
        break;
      case 'lockedOut':
        setPin('');
        setError(undefined);
        setHelper(undefined);
        setNow(Date.now());
        setLockedUntil(Date.now() + result.remainingMs);
        break;
      case 'notConfigured':
        setPin('');
        setError(undefined);
        setHelper(undefined);
        break;
    }
  }, [pin, submitPin, t]);

  return (
    <Screen scrollable>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          gap: theme.spacing.lg,
        }}>
        <Text variant="display">{t('auth.pin.title')}</Text>
        <Text variant="body" color="textSecondary">
          {t('auth.pin.description')}
        </Text>

        <TextField
          label={t('auth.pin.field.label')}
          placeholder={t('auth.pin.field.placeholder')}
          value={pin}
          onChangeText={value => {
            setError(undefined);
            setPin(value.replace(/\D/g, '').slice(0, PIN_LENGTH));
          }}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={PIN_LENGTH}
          editable={!isLocked && !busy}
          errorText={error}
          helperText={helper}
          onSubmitEditing={handleSubmit}
          returnKeyType="done"
          testID="pin-input"
        />

        {isLocked ? (
          <Text variant="body" color="danger">
            {t('auth.pin.lockedFor', {count: lockSecondsLeft})}
          </Text>
        ) : null}

        <Button
          label={t('auth.pin.action.unlock')}
          onPress={handleSubmit}
          disabled={isLocked || pin.length !== PIN_LENGTH}
          loading={busy}
          testID="pin-submit"
        />
      </View>
    </Screen>
  );
}
