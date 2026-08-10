import {
  NativeModules,
  PermissionsAndroid,
  Platform,
  TurboModuleRegistry,
} from 'react-native';

export type SttErrorCode =
  | 'permission_denied'
  | 'language_missing'
  | 'start_failed'
  | 'no_match'
  | 'unavailable';

export interface SttResult {
  ok: true;
  transcript: string;
}

export interface SttFailure {
  ok: false;
  error: {code: SttErrorCode; message: string};
}

export type SttListenResult = SttResult | SttFailure;

type VoiceApi = {
  start: (locale: string) => Promise<void>;
  stop: () => Promise<void>;
  destroy: () => Promise<void>;
  removeAllListeners: () => void;
  onSpeechResults: ((event: {value?: string[]}) => void) | null;
  onSpeechError:
    | ((event: {error?: {message?: string}}) => void)
    | null;
};

function isNativeVoiceAvailable(): boolean {
  try {
    if (TurboModuleRegistry.get('Voice') != null) {
      return true;
    }
  } catch {
    // registry may throw on some hosts
  }
  return NativeModules.Voice != null;
}

function loadVoiceApi(): VoiceApi | null {
  if (!isNativeVoiceAvailable()) {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-voice/voice') as {
      default: VoiceApi;
    };
    return mod.default ?? null;
  } catch {
    return null;
  }
}

async function safeDestroy(voice: VoiceApi): Promise<void> {
  try {
    await voice.destroy();
  } catch {
    // Native module may be missing or already torn down (New Arch race).
  }
  try {
    voice.removeAllListeners();
  } catch {
    // ignore
  }
}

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
  const voice = loadVoiceApi();
  if (!voice) {
    return {
      ok: false,
      error: {
        code: 'unavailable',
        message: 'Voice native module is not available',
      },
    };
  }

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
      void safeDestroy(voice).then(() => resolve(result));
    };

    const timer = setTimeout(() => {
      void voice.stop().catch(() => undefined);
      finish({
        ok: false,
        error: {code: 'no_match', message: 'STT timeout'},
      });
    }, timeoutMs);

    voice.onSpeechResults = event => {
      const transcript = event.value?.[0]?.trim();
      if (transcript) {
        finish({ok: true, transcript});
      }
    };

    voice.onSpeechError = event => {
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

    void voice.start(locale).catch((error: unknown) => {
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
  const voice = loadVoiceApi();
  if (!voice) {
    return;
  }
  try {
    await voice.stop();
  } catch {
    // ignore
  }
}
