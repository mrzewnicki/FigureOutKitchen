import {create} from 'zustand';

import {appConfig} from '@/config/appConfig';
import {
  PinAttemptState,
  initialPinAttemptState,
  isLockedOut,
  isPinFormatValid,
  isSessionValid,
  registerFailedAttempt,
  registerSuccessfulAttempt,
  remainingAttempts,
  verifyPin,
} from '@/domain/auth/pinPolicy';
import {
  clearSecure,
  readSecureJson,
  writeSecureJson,
} from '@/services/storage/secureStore';

export type PinSubmitResult =
  | {status: 'unlocked'}
  | {status: 'invalidFormat'}
  | {status: 'wrongPin'; attemptsLeft: number}
  | {status: 'lockedOut'; remainingMs: number};

interface PinSession {
  unlockedAt: number;
}

interface PinGateState {
  isReady: boolean;
  isUnlocked: boolean;
  attempts: PinAttemptState;
  restore: () => Promise<void>;
  submitPin: (pin: string) => Promise<PinSubmitResult>;
  lock: () => Promise<void>;
}

export const usePinGateStore = create<PinGateState>((set, get) => ({
  isReady: false,
  isUnlocked: false,
  attempts: initialPinAttemptState,

  restore: async () => {
    const [session, attempts] = await Promise.all([
      readSecureJson<PinSession>('pinSession'),
      readSecureJson<PinAttemptState>('pinAttempts'),
    ]);

    set({
      isReady: true,
      isUnlocked: isSessionValid(session?.unlockedAt ?? null, Date.now()),
      attempts: attempts ?? initialPinAttemptState,
    });
  },

  submitPin: async pin => {
    const now = Date.now();
    const current = get().attempts;

    if (isLockedOut(current, now)) {
      return {
        status: 'lockedOut',
        remainingMs: (current.lockedUntil ?? now) - now,
      };
    }

    if (!isPinFormatValid(pin)) {
      return {status: 'invalidFormat'};
    }

    if (!verifyPin(pin, appConfig.pinHash)) {
      const next = registerFailedAttempt(current, now);
      set({attempts: next});
      await writeSecureJson('pinAttempts', next);

      if (isLockedOut(next, now)) {
        return {
          status: 'lockedOut',
          remainingMs: (next.lockedUntil ?? now) - now,
        };
      }
      return {status: 'wrongPin', attemptsLeft: remainingAttempts(next)};
    }

    const cleared = registerSuccessfulAttempt();
    set({attempts: cleared, isUnlocked: true});
    await Promise.all([
      clearSecure('pinAttempts'),
      writeSecureJson('pinSession', {unlockedAt: now} satisfies PinSession),
    ]);

    return {status: 'unlocked'};
  },

  lock: async () => {
    set({isUnlocked: false});
    await clearSecure('pinSession');
  },
}));
