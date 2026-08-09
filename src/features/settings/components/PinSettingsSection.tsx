import React, {useState} from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {PIN_LENGTH} from '@/domain/auth/pinPolicy';
import {usePinGateStore} from '@/features/auth/store/usePinGateStore';
import {Button, Text, TextField, useToast} from '@/ui/components';
import {useTheme} from '@/ui/theme';

/**
 * Ustawianie / zmiana / wyłączenie 4-cyfrowego PIN w Keychain.
 */
export function PinSettingsSection() {
  const {t} = useTranslation();
  const theme = useTheme();
  const toast = useToast();
  const isPinEnabled = usePinGateStore(state => state.isPinEnabled);
  const setPin = usePinGateStore(state => state.setPin);
  const clearPin = usePinGateStore(state => state.clearPin);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const digitsOnly = (value: string) =>
    value.replace(/\D/g, '').slice(0, PIN_LENGTH);

  const clearFields = () => {
    setCurrent('');
    setNext('');
    setConfirm('');
    setError(undefined);
  };

  const onSave = async () => {
    setBusy(true);
    setError(undefined);
    const result = await setPin({
      current: isPinEnabled ? current : undefined,
      next,
      confirm,
    });
    setBusy(false);

    switch (result.status) {
      case 'ok':
        clearFields();
        toast.show({message: t('settings.pin.saved'), tone: 'success'});
        break;
      case 'invalidFormat':
        setError(t('settings.pin.error.format'));
        break;
      case 'mismatch':
        setError(t('settings.pin.error.mismatch'));
        break;
      case 'wrongCurrent':
        setError(t('settings.pin.error.wrongCurrent'));
        break;
      case 'notConfigured':
        setError(t('settings.pin.error.generic'));
        break;
    }
  };

  const onClear = async () => {
    setBusy(true);
    setError(undefined);
    const result = await clearPin(current);
    setBusy(false);

    switch (result.status) {
      case 'ok':
        clearFields();
        toast.show({message: t('settings.pin.cleared'), tone: 'success'});
        break;
      case 'wrongCurrent':
        setError(t('settings.pin.error.wrongCurrent'));
        break;
      case 'notConfigured':
        clearFields();
        break;
      default:
        setError(t('settings.pin.error.format'));
        break;
    }
  };

  return (
    <View style={{gap: theme.spacing.md}}>
      <Text variant="caption" color="textSecondary">
        {isPinEnabled
          ? t('settings.pin.statusEnabled')
          : t('settings.pin.statusDisabled')}
      </Text>

      {isPinEnabled ? (
        <TextField
          label={t('settings.pin.current')}
          value={current}
          onChangeText={value => setCurrent(digitsOnly(value))}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={PIN_LENGTH}
          errorText={error}
        />
      ) : null}

      <TextField
        label={
          isPinEnabled ? t('settings.pin.next') : t('settings.pin.new')
        }
        value={next}
        onChangeText={value => {
          setError(undefined);
          setNext(digitsOnly(value));
        }}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={PIN_LENGTH}
        errorText={!isPinEnabled ? error : undefined}
      />

      <TextField
        label={t('settings.pin.confirm')}
        value={confirm}
        onChangeText={value => {
          setError(undefined);
          setConfirm(digitsOnly(value));
        }}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={PIN_LENGTH}
      />

      <Button
        label={
          isPinEnabled
            ? t('settings.pin.action.change')
            : t('settings.pin.action.enable')
        }
        onPress={() => void onSave()}
        loading={busy}
        disabled={
          next.length !== PIN_LENGTH ||
          confirm.length !== PIN_LENGTH ||
          (isPinEnabled && current.length !== PIN_LENGTH)
        }
      />

      {isPinEnabled ? (
        <Button
          label={t('settings.pin.action.disable')}
          variant="ghost"
          onPress={() => void onClear()}
          loading={busy}
          disabled={current.length !== PIN_LENGTH}
        />
      ) : null}
    </View>
  );
}
