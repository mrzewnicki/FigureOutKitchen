import {useCallback, useState} from 'react';
import {useNavigation} from '@react-navigation/native';
import type {NavigationProp, ParamListBase} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';

import {parseCommand} from '@/domain/voice/parseCommand';
import {ParsedVoiceCommand} from '@/domain/voice/types';
import {useCookingSessionStore} from '@/features/cooking/store/useCookingSessionStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {parseVoiceCommandWithAi} from '@/services/ai/useCases/parseVoiceCommand';
import {listenOnce, stopListening} from '@/services/voice/sttClient';
import {speak, stopSpeaking} from '@/services/voice/ttsClient';

import {executeVoiceIntent} from '../executeVoiceIntent';
import {useVoiceDialogStore} from '../store/useVoiceDialogStore';

export function useVoiceAssistant() {
  const {t} = useTranslation();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const settings = useSettingsStore(state => state.settings);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState<string | undefined>();
  const [feedback, setFeedback] = useState<string | undefined>();
  const dialog = useVoiceDialogStore();

  const maybeSpeak = useCallback(
    async (text?: string) => {
      if (!settings.ttsEnabled || !text) {
        return;
      }
      await speak(text, {rate: settings.ttsRate});
    },
    [settings.ttsEnabled, settings.ttsRate],
  );

  const resolveCommand = useCallback(
    async (raw: string): Promise<ParsedVoiceCommand> => {
      const parsed = parseCommand(raw);
      if (parsed.intent !== 'UNKNOWN') {
        return parsed;
      }
      const ai = await parseVoiceCommandWithAi({transcript: raw});
      if (!ai.ok) {
        return parsed;
      }
      return ai.value;
    },
    [],
  );

  const runCommand = useCallback(
    async (command: ParsedVoiceCommand, confirmed?: boolean) => {
      if (dialog.isExpired()) {
        dialog.clear();
      }

      const translate = (key: string, params?: Record<string, string | number>) =>
        String(t(key as never, params as never));

      const result = await executeVoiceIntent(command, {
        navigation,
        confirmed,
        t: translate,
      });

      if (result.kind === 'need_confirm') {
        dialog.setPending(command, true);
        const message = translate(result.messageKey ?? 'voice.mic.confirm');
        setFeedback(message);
        await maybeSpeak(result.speakText ?? message);
        return;
      }

      if (result.kind === 'need_clarify') {
        const canAsk = dialog.bumpClarify();
        if (!canAsk) {
          dialog.clear();
          setFeedback(translate('voice.mic.notUnderstood'));
          return;
        }
        dialog.setPending(command, false);
        const message = translate(
          result.messageKey ?? 'voice.mic.notUnderstood',
          result.messageParams,
        );
        setFeedback(message);
        await maybeSpeak(message);
        return;
      }

      if (result.kind === 'read') {
        const session = useCookingSessionStore.getState().session;
        const recipe = session
          ? useRecipesStore
              .getState()
              .recipes.find(item => item.id === session.recipeId)
          : undefined;
        const stepText = recipe?.steps[session?.currentStepIndex ?? 0]?.description;
        if (stepText) {
          setFeedback(stepText);
          await maybeSpeak(stepText);
        }
        dialog.clear();
        return;
      }

      dialog.clear();
      if (result.messageKey) {
        const message = translate(result.messageKey, result.messageParams);
        setFeedback(message);
        await maybeSpeak(result.speakText ?? message);
      }
    },
    [dialog, maybeSpeak, navigation, t],
  );

  const handleTranscript = useCallback(
    async (raw: string) => {
      setTranscript(raw);
      const normalized = raw.trim().toLowerCase();
      if (
        dialog.awaitingConfirmation &&
        dialog.pending &&
        (normalized === 'tak' || normalized === 'potwierdzam')
      ) {
        await runCommand(dialog.pending, true);
        return;
      }
      if (
        dialog.awaitingConfirmation &&
        (normalized === 'nie' || normalized === 'anuluj')
      ) {
        dialog.clear();
        setFeedback(t('voice.mic.cancelled'));
        await maybeSpeak(t('voice.mic.cancelled'));
        return;
      }

      const command = await resolveCommand(raw);
      await runCommand(command, false);
    },
    [dialog, maybeSpeak, resolveCommand, runCommand, t],
  );

  const startListening = useCallback(async () => {
    if (!settings.voiceAssistantEnabled) {
      return;
    }
    setListening(true);
    setFeedback(t('voice.mic.listening'));
    await stopSpeaking();
    try {
      const result = await listenOnce();
      if (!result.ok) {
        const key =
          result.error.code === 'permission_denied'
            ? 'voice.mic.permissionDenied'
            : result.error.code === 'language_missing'
              ? 'voice.mic.languageMissing'
              : 'voice.mic.notUnderstood';
        setFeedback(t(key));
        return;
      }
      await handleTranscript(result.transcript);
    } finally {
      setListening(false);
      await stopListening();
    }
  }, [handleTranscript, settings.voiceAssistantEnabled, t]);

  return {
    enabled: settings.voiceAssistantEnabled,
    continuousInCooking: settings.cookingContinuousListen,
    listening,
    transcript,
    feedback,
    startListening,
    stopSpeaking,
  };
}
