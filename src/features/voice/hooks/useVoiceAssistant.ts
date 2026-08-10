import {useCallback, useEffect, useRef, useState} from 'react';
import {useNavigation} from '@react-navigation/native';
import type {NavigationProp, ParamListBase} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';

import {
  isCancelPhrase,
  isConfirmPhrase,
} from '@/domain/voice/confirmPhrases';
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

/** Domyślny czas widoczności komunikatu błędu / wyniku. */
const FEEDBACK_AUTO_HIDE_MS = 4_000;

/** Potwierdzenia / dopytania zostają dłużej (do tapnięcia lub kolejnej komendy). */
const FEEDBACK_DIALOG_MS = 12_000;

export function useVoiceAssistant() {
  const {t} = useTranslation();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const settings = useSettingsStore(state => state.settings);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState<string | undefined>();
  const [feedback, setFeedback] = useState<string | undefined>();
  const awaitingConfirmation = useVoiceDialogStore(
    state => state.awaitingConfirmation,
  );
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimer.current !== null) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  const dismissFeedback = useCallback(() => {
    clearHideTimer();
    setFeedback(undefined);
    setTranscript(undefined);
  }, [clearHideTimer]);

  const showFeedback = useCallback(
    (
      message: string,
      options?: {durationMs?: number | null; clearTranscript?: boolean},
    ) => {
      clearHideTimer();
      setFeedback(message);
      if (options?.clearTranscript) {
        setTranscript(undefined);
      }

      const durationMs = options?.durationMs;
      if (durationMs === null) {
        // Trwałe do kolejnej akcji / dismissFeedback (np. „słucham…”).
        return;
      }

      hideTimer.current = setTimeout(() => {
        hideTimer.current = null;
        setFeedback(undefined);
        setTranscript(undefined);
      }, durationMs ?? FEEDBACK_AUTO_HIDE_MS);
    },
    [clearHideTimer],
  );

  useEffect(() => clearHideTimer, [clearHideTimer]);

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
      const dialog = useVoiceDialogStore.getState();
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
        useVoiceDialogStore.getState().setPending(command, true);
        const message = translate(result.messageKey ?? 'voice.mic.confirm');
        showFeedback(message, {durationMs: FEEDBACK_DIALOG_MS});
        await maybeSpeak(result.speakText ?? message);
        return;
      }

      if (result.kind === 'need_clarify') {
        const canAsk = useVoiceDialogStore.getState().bumpClarify();
        if (!canAsk) {
          useVoiceDialogStore.getState().clear();
          showFeedback(translate('voice.mic.notUnderstood'));
          return;
        }
        useVoiceDialogStore.getState().setPending(command, false);
        const message = translate(
          result.messageKey ?? 'voice.mic.notUnderstood',
          result.messageParams,
        );
        showFeedback(message, {durationMs: FEEDBACK_DIALOG_MS});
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
        const stepText =
          recipe?.steps[session?.currentStepIndex ?? 0]?.description;
        if (stepText) {
          showFeedback(stepText, {durationMs: FEEDBACK_DIALOG_MS});
          await maybeSpeak(stepText);
        }
        useVoiceDialogStore.getState().clear();
        return;
      }

      useVoiceDialogStore.getState().clear();
      if (result.messageKey) {
        const message = translate(result.messageKey, result.messageParams);
        showFeedback(message);
        await maybeSpeak(result.speakText ?? message);
      } else {
        dismissFeedback();
      }
    },
    [dismissFeedback, maybeSpeak, navigation, showFeedback, t],
  );

  const confirmPending = useCallback(async () => {
    const dialog = useVoiceDialogStore.getState();
    if (!dialog.awaitingConfirmation || !dialog.pending) {
      return;
    }
    await runCommand(dialog.pending, true);
  }, [runCommand]);

  const handleTranscript = useCallback(
    async (raw: string) => {
      setTranscript(raw);
      const dialog = useVoiceDialogStore.getState();

      if (dialog.awaitingConfirmation && dialog.pending) {
        if (isConfirmPhrase(raw)) {
          await runCommand(dialog.pending, true);
          return;
        }
        if (isCancelPhrase(raw)) {
          dialog.clear();
          showFeedback(t('voice.mic.cancelled'));
          await maybeSpeak(t('voice.mic.cancelled'));
          return;
        }
        // Ani confirm, ani cancel — nie parsuj nowego intentu; ponów pytanie.
        const message = t('voice.mic.confirm');
        showFeedback(message, {durationMs: FEEDBACK_DIALOG_MS});
        await maybeSpeak(message);
        return;
      }

      const command = await resolveCommand(raw);
      await runCommand(command, false);
    },
    [maybeSpeak, resolveCommand, runCommand, showFeedback, t],
  );

  const startListening = useCallback(async () => {
    if (!settings.voiceAssistantEnabled) {
      return;
    }
    setListening(true);
    showFeedback(t('voice.mic.listening'), {
      durationMs: null,
      clearTranscript: true,
    });
    await stopSpeaking();
    try {
      const result = await listenOnce();
      if (!result.ok) {
        const key =
          result.error.code === 'permission_denied'
            ? 'voice.mic.permissionDenied'
            : result.error.code === 'language_missing'
              ? 'voice.mic.languageMissing'
              : result.error.code === 'unavailable'
                ? 'voice.mic.unavailable'
                : 'voice.mic.notUnderstood';
        showFeedback(t(key), {clearTranscript: true});
        return;
      }
      await handleTranscript(result.transcript);
    } finally {
      setListening(false);
      await stopListening();
    }
  }, [
    handleTranscript,
    settings.voiceAssistantEnabled,
    showFeedback,
    t,
  ]);

  return {
    enabled: settings.voiceAssistantEnabled,
    continuousInCooking: settings.cookingContinuousListen,
    listening,
    transcript,
    feedback,
    awaitingConfirmation,
    startListening,
    confirmPending,
    dismissFeedback,
    stopSpeaking,
  };
}
