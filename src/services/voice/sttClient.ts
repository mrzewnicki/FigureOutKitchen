import {PermissionsAndroid, Platform} from 'react-native';
import Voice from '@react-native-voice/voice';

export type SttErrorCode =
  | 'permission_denied'
  | 'language_missing'
  | 'start_failed'
  | 'no_match';

export interface SttResult {
  ok: true;
  transcript: string;
}

export interface SttFailure {
  ok: false;
  error: {code: SttErrorCode; message: string};
}

export type SttListenResult = SttResult | SttFailure;

export async function ensureRecordAudioPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const current = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  );
  if (current) {
    return true;
  }
  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  );
  return granted === PermissionsAndroid.RESULTS.GRANTED;
}

/**
 * Jednorazowe nasłuchiwanie push-to-talk (pl-PL).
 */
export async function listenOnce(options?: {
  locale?: string;
  timeoutMs?: number;
}): Promise<SttListenResult> {
  const permitted = await ensureRecordAudioPermission();
  if (!permitted) {
    return {
      ok: false,
      error: {code: 'permission_denied', message: 'RECORD_AUDIO denied'},
    };
  }

  const locale = options?.locale ?? 'pl-PL';
  const timeoutMs = options?.timeoutMs ?? 12_000;

  return new Promise(resolve => {
    let settled = false;
    const finish = (result: SttListenResult) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      void Voice.destroy().then(() => Voice.removeAllListeners());
      resolve(result);
    };

    const timer = setTimeout(() => {
      void Voice.stop();
      finish({
        ok: false,
        error: {code: 'no_match', message: 'STT timeout'},
      });
    }, timeoutMs);

    Voice.onSpeechResults = event => {
      const transcript = event.value?.[0]?.trim();
      if (transcript) {
        finish({ok: true, transcript});
      }
    };

    Voice.onSpeechError = event => {
      const message = String(event.error?.message ?? 'STT error');
      const languageMissing =
        /language|locale|not available|recognizer/i.test(message);
      finish({
        ok: false,
        error: {
          code: languageMissing ? 'language_missing' : 'start_failed',
          message,
        },
      });
    };

    void Voice.start(locale).catch((error: unknown) => {
      finish({
        ok: false,
        error: {
          code: 'start_failed',
          message: error instanceof Error ? error.message : 'start failed',
        },
      });
    });
  });
}

export async function stopListening(): Promise<void> {
  try {
    await Voice.stop();
  } catch {
    // ignore
  }
}
