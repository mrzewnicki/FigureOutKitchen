import React from 'react';
import {Pressable, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Mic} from 'lucide-react-native';

import {Text} from '@/ui/components';
import {minTouchSize, useTheme} from '@/ui/theme';

import {useVoiceAssistant} from '../hooks/useVoiceAssistant';

/**
 * FAB mikrofonu — ukryty, gdy asystent wyłączony w ustawieniach.
 */
export function VoiceMicButton() {
  const {t} = useTranslation();
  const theme = useTheme();
  const voice = useVoiceAssistant();

  if (!voice.enabled) {
    return null;
  }

  return (
    <View
      style={{
        position: 'absolute',
        right: theme.spacing.lg,
        bottom: theme.spacing.lg,
        alignItems: 'flex-end',
        gap: theme.spacing.xs,
      }}
      pointerEvents="box-none">
      {voice.feedback ? (
        <View
          style={{
            maxWidth: 240,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.md,
            padding: theme.spacing.sm,
            borderWidth: 1,
            borderColor: theme.colors.outline,
          }}>
          <Text variant="caption">{voice.feedback}</Text>
          {voice.transcript ? (
            <Text variant="caption" color="textSecondary">
              {voice.transcript}
            </Text>
          ) : null}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('voice.mic.label')}
        onPress={() => {
          void voice.startListening();
        }}
        onLongPress={() => {
          void voice.stopSpeaking();
        }}
        style={{
          width: minTouchSize + 8,
          height: minTouchSize + 8,
          borderRadius: (minTouchSize + 8) / 2,
          backgroundColor: voice.listening
            ? theme.colors.danger
            : theme.colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Mic size={22} color={theme.colors.textOnPrimary} />
      </Pressable>
    </View>
  );
}
