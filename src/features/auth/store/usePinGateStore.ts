import {create} from 'zustand';

import {
  PinAttemptState,
  hashPin,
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
  | {status: 'lockedOut'; remainingMs: number}
  | {status: 'notConfigured'};

export type PinSetupResult =
  | {status: 'ok'}
  | {status: 'invalidFormat'}
  | {status: 'mismatch'}
  | {status: 'wrongCurrent'}
  | {status: 'notConfigured'};

interface PinSession {
  unlockedAt: number;
}

interface StoredPinHash {
  hash: string;
}

interface PinGateState {
  isReady: boolean;
  /** Czy użytkownik ustawił PIN w ustawieniach. */
  isPinEnabled: boolean;
  isUnlocked: boolean;
  attempts: PinAttemptState;
  restore: () => Promise<void>;
  submitPin: (pin: string) => Promise<PinSubmitResult>;
  /** Pierwsze ustawienie albo zmiana PIN (wymaga current, gdy PIN już jest). */
  setPin: (input: {
    current?: string;
    next: string;
    confirm: string;
  }) => Promise<PinSetupResult>;
  /** Wyłączenie bramki — wymaga aktualnego PIN. */
  clearPin: (current: string) => Promise<PinSetupResult>;
  lock: () => Promise<void>;
}

async function readPinHash(): Promise<string | undefined> {
  const stored = await readSecureJson<StoredPinHash>('pinHash');
  const hash = stored?.hash?.trim() ?? '';
  return hash.length > 0 ? hash : undefined;
}

export const usePinGateStore = create<PinGateState>((set, get) => ({
  isReady: false,
  isPinEnabled: false,
  isUnlocked: false,
  attempts: initialPinAttemptState,

  restore: async () => {
    const [session, attempts, pinHash] = await Promise.all([
      readSecureJson<PinSession>('pinSession'),
      readSecureJson<PinAttemptState>('pinAttempts'),
      readPinHash(),
    ]);

    const isPinEnabled = pinHash !== undefined;
    set({
      isReady: true,
      isPinEnabled,
      // Bez PIN-u bramka jest wyłączona — od razu wpuszczamy dalej.
      isUnlocked:
        !isPinEnabled ||
        isSessionValid(session?.unlockedAt ?? null, Date.now()),
      attempts: attempts ?? initialPinAttemptState,
    });
  },

  submitPin: async pin => {
    const now = Date.now();
    const current = get().attempts;
    const expectedHash = await readPinHash();

    if (expectedHash === undefined) {
      set({isPinEnabled: false, isUnlocked: true});
      return {status: 'notConfigured'};
    }

    if (isLockedOut(current, now)) {
      return {
        status: 'lockedOut',
        remainingMs: (current.lockedUntil ?? now) - now,
      };
    }

    if (!isPinFormatValid(pin)) {
      return {status: 'invalidFormat'};
    }

    if (!verifyPin(pin, expectedHash)) {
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
    set({attempts: cleared, isUnlocked: true, isPinEnabled: true});
    await Promise.all([
      clearSecure('pinAttempts'),
      writeSecureJson('pinSession', {unlockedAt: now} satisfies PinSession),
    ]);

    return {status: 'unlocked'};
  },

  setPin: async ({current, next, confirm}) => {
    const existing = await readPinHash();

    if (existing !== undefined) {
      if (current === undefined || !verifyPin(current, existing)) {
        return {status: 'wrongCurrent'};
      }
    }

    if (!isPinFormatValid(next) || !isPinFormatValid(confirm)) {
      return {status: 'invalidFormat'};
    }
    if (next !== confirm) {
      return {status: 'mismatch'};
    }

    const hash = hashPin(next);
    if (hash === undefined) {
      return {status: 'invalidFormat'};
    }

    await writeSecureJson('pinHash', {hash} satisfies StoredPinHash);
    const cleared = registerSuccessfulAttempt();
    set({
      isPinEnabled: true,
      isUnlocked: true,
      attempts: cleared,
    });
    await Promise.all([
      clearSecure('pinAttempts'),
      writeSecureJson('pinSession', {
        unlockedAt: Date.now(),
      } satisfies PinSession),
    ]);

    return {status: 'ok'};
  },

  clearPin: async current => {
    const existing = await readPinHash();
    if (existing === undefined) {
      return {status: 'notConfigured'};
    }
    if (!verifyPin(current, existing)) {
      return {status: 'wrongCurrent'};
    }

    await Promise.all([
      clearSecure('pinHash'),
      clearSecure('pinAttempts'),
      clearSecure('pinSession'),
    ]);
    set({
      isPinEnabled: false,
      isUnlocked: true,
      attempts: initialPinAttemptState,
    });
    return {status: 'ok'};
  },

  lock: async () => {
    const enabled = (await readPinHash()) !== undefined;
    if (!enabled) {
      set({isPinEnabled: false, isUnlocked: true});
      await clearSecure('pinSession');
      return;
    }
    set({isUnlocked: false, isPinEnabled: true});
    await clearSecure('pinSession');
  },
}));
