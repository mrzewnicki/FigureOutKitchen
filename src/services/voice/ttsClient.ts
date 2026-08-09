import Tts from 'react-native-tts';

let configured = false;

async function ensureConfigured(rate: number): Promise<void> {
  if (!configured) {
    try {
      await Tts.setDefaultLanguage('pl-PL');
    } catch {
      // urządzenie może nie mieć pl-PL — próbujemy dalej
    }
    configured = true;
  }
  try {
    await Tts.setDefaultRate(Math.min(1.5, Math.max(0.5, rate)));
  } catch {
    // ignore
  }
}

export async function speak(
  text: string,
  options?: {rate?: number},
): Promise<void> {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return;
  }
  await ensureConfigured(options?.rate ?? 1);
  await stopSpeaking();
  await Tts.speak(trimmed);
}

export async function stopSpeaking(): Promise<void> {
  try {
    await Tts.stop();
  } catch {
    // ignore
  }
}
