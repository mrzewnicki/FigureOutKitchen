import React from 'react';
import {Pressable, useWindowDimensions, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Mic} from 'lucide-react-native';

import {
  SIDE_RAIL_EDGE_INSET,
  Text,
  useSideActionRailInsets,
} from '@/ui/components';
import {minTouchSize, useTheme} from '@/ui/theme';

import {useVoiceAssistant} from '../hooks/useVoiceAssistant';

/**
 * Przycisk mikrofonu asystenta — bez własnego pozycjonowania.
 * Umieszczany w `SideActionRail` (MainTabs). Ukryty, gdy asystent wyłączony.
 *
 * Feedback jest obok mikrofonu w stronę środka ekranu (nie nad nim),
 * żeby FAB nie przesuwał się przy pojawieniu komunikatu.
 */
export function VoiceMicButton() {
  const {t} = useTranslation();
  const theme = useTheme();
  const voice = useVoiceAssistant();
  const {controlsSide} = useSideActionRailInsets();
  const {width: windowWidth} = useWindowDimensions();

  if (!voice.enabled) {
    return null;
  }

  const feedbackGap = theme.spacing.sm;
  const feedbackTowardCenter =
    controlsSide === 'right'
      ? {right: minTouchSize + feedbackGap}
      : {left: minTouchSize + feedbackGap};

  // Szerokość w stronę środka: ekran − szyna − odstęp − gutter przeciwnej krawędzi.
  const feedbackMaxWidth = Math.max(
    minTouchSize * 2,
    windowWidth -
      SIDE_RAIL_EDGE_INSET -
      minTouchSize -
      feedbackGap -
      theme.spacing.lg * 2,
  );

  return (
    <View
      style={{
        width: minTouchSize,
        height: minTouchSize,
        overflow: 'visible',
      }}>
      {voice.feedback ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            voice.awaitingConfirmation
              ? t('voice.mic.confirm')
              : t('voice.mic.dismissFeedback')
          }
          onPress={() => {
            if (voice.awaitingConfirmation) {
              void voice.confirmPending();
              return;
            }
            voice.dismissFeedback();
          }}
          style={{
            position: 'absolute',
            bottom: 0,
            // Stała szerokość w stronę środka — komunikat rośnie w poziomie, nie w górę.
            width: feedbackMaxWidth,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.md,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.sm,
            borderWidth: 1,
            borderColor: theme.colors.outline,
            ...feedbackTowardCenter,
          }}>
          <Text
            variant="caption"
            align={controlsSide === 'right' ? 'right' : 'left'}>
            {voice.feedback}
          </Text>
          {voice.transcript ? (
            <Text
              variant="caption"
              color="textSecondary"
              align={controlsSide === 'right' ? 'right' : 'left'}>
              {voice.transcript}
            </Text>
          ) : null}
        </Pressable>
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
        style={({pressed}) => ({
          width: minTouchSize,
          height: minTouchSize,
          borderRadius: minTouchSize / 2,
          backgroundColor: voice.listening
            ? theme.colors.danger
            : theme.colors.surface,
          borderWidth: 1,
          borderColor: voice.listening
            ? theme.colors.danger
            : theme.colors.outline,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.75 : 1,
        })}>
        <Mic
          size={22}
          color={
            voice.listening
              ? theme.colors.textOnPrimary
              : theme.colors.primary
          }
        />
      </Pressable>
    </View>
  );
}
