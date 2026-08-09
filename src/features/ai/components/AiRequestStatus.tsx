import React from 'react';
import {ActivityIndicator, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {AI_DAILY_REQUEST_LIMIT} from '@/domain/types';
import {AiError, AiErrorCode} from '@/services/ai/types';
import {Button, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

export interface AiRequestStatusProps {
  loading: boolean;
  error: AiError | null;
  onCancel?: () => void;
  testID?: string;
}

type AiErrorI18nKey =
  | 'ai.error.network'
  | 'ai.error.timeout'
  | 'ai.error.unauthorized'
  | 'ai.error.rate_limit'
  | 'ai.error.invalid_response'
  | 'ai.error.daily_limit'
  | 'ai.error.not_configured'
  | 'ai.error.generic';

const ERROR_KEY: Record<AiErrorCode, AiErrorI18nKey> = {
  network: 'ai.error.network',
  timeout: 'ai.error.timeout',
  unauthorized: 'ai.error.unauthorized',
  rate_limit: 'ai.error.rate_limit',
  invalid_response: 'ai.error.invalid_response',
  daily_limit: 'ai.error.daily_limit',
  not_configured: 'ai.error.not_configured',
  cancelled: 'ai.error.generic',
};

/**
 * Wskaźnik postępu AI z anulowaniem oraz komunikatem błędu z i18n.
 */
export function AiRequestStatus({
  loading,
  error,
  onCancel,
  testID,
}: AiRequestStatusProps) {
  const {t} = useTranslation();
  const theme = useTheme();

  if (!loading && !error) {
    return null;
  }

  const showError = error !== null && error.code !== 'cancelled';

  return (
    <View
      testID={testID}
      style={{gap: theme.spacing.sm}}
      accessibilityLiveRegion="polite">
      {loading ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.md,
          }}>
          <ActivityIndicator color={theme.colors.primary} />
          {onCancel ? (
            <Button
              label={t('ai.action.cancel')}
              variant="ghost"
              fullWidth={false}
              onPress={onCancel}
            />
          ) : null}
        </View>
      ) : null}

      {showError && error ? (
        <View style={{gap: theme.spacing.xs}}>
          <Text variant="caption" color="danger">
            {t(ERROR_KEY[error.code])}
          </Text>
          {error.code === 'daily_limit' ? (
            <Text variant="caption" color="textSecondary">
              {t('ai.limitReached', {count: AI_DAILY_REQUEST_LIMIT})}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
