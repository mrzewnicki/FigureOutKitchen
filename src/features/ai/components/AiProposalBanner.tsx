import React from 'react';
import {View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Sparkles} from 'lucide-react-native';

import {Badge} from '@/ui/components';
import {useTheme} from '@/ui/theme';

export interface AiProposalBannerProps {
  testID?: string;
}

/** Wizualne oznaczenie propozycji AI — docs/06-features/09-ai.md. */
export function AiProposalBanner({testID}: AiProposalBannerProps) {
  const {t} = useTranslation();
  const theme = useTheme();

  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
      }}
      accessibilityRole="text"
      accessibilityLabel={t('ai.proposalLabel')}>
      <Sparkles size={16} color={theme.colors.info} />
      <Badge label={t('ai.proposalLabel')} tone="info" />
    </View>
  );
}
