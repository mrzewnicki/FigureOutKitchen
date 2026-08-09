import {sha256} from 'js-sha256';

/** Liczba cyfr kodu PIN. */
export const PIN_LENGTH = 4;

/** Po tylu nieudanych próbach z rzędu włącza się blokada czasowa. */
export const MAX_ATTEMPTS_BEFORE_LOCKOUT = 5;

/** Narastające opóźnienia: 30 s, 2 min, 10 min. */
export const LOCKOUT_STEPS_MS = [30_000, 120_000, 600_000] as const;

/** Jak długo utrzymuje się odblokowana sesja (30 dni). */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface PinAttemptState {
  /** Nieudane próby od ostatniej blokady lub od ostatniego sukcesu. */
  failedAttempts: number;
  /** Ile razy blokada już się włączyła — wyznacza długość kolejnej. */
  lockoutLevel: number;
  /** Znacznik czasu (ms), do którego obowiązuje blokada. */
  lockedUntil: number | null;
}

export const initialPinAttemptState: PinAttemptState = {
  failedAttempts: 0,
  lockoutLevel: 0,
  lockedUntil: null,
};

export function isPinFormatValid(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);
}

/**
 * Porównujemy hash, nie sam kod — kod nie występuje w kodzie źródłowym
 * ani w pamięci dłużej niż to konieczne.
 */
export function hashPin(pin: string): string | undefined {
  if (!isPinFormatValid(pin)) {
    return undefined;
  }
  return sha256(pin);
}

export function verifyPin(pin: string, expectedHash: string): boolean {
  const hash = hashPin(pin);
  if (hash === undefined || expectedHash.length === 0) {
    return false;
  }
  return hash === expectedHash.toLowerCase();
}

export function isLockedOut(state: PinAttemptState, now: number): boolean {
  return state.lockedUntil !== null && state.lockedUntil > now;
}

export function lockoutRemainingMs(
  state: PinAttemptState,
  now: number,
): number {
  if (state.lockedUntil === null) {
    return 0;
  }
  return Math.max(0, state.lockedUntil - now);
}

export function remainingAttempts(state: PinAttemptState): number {
  return Math.max(0, MAX_ATTEMPTS_BEFORE_LOCKOUT - state.failedAttempts);
}

/** Długość blokady dla danego poziomu; ostatni krok powtarza się w nieskończoność. */
export function lockoutDurationMs(lockoutLevel: number): number {
  const lastIndex = LOCKOUT_STEPS_MS.length - 1;
  const index = Math.min(Math.max(lockoutLevel, 0), lastIndex);
  return LOCKOUT_STEPS_MS[index] ?? LOCKOUT_STEPS_MS[lastIndex]!;
}

export function registerFailedAttempt(
  state: PinAttemptState,
  now: number,
): PinAttemptState {
  const failedAttempts = state.failedAttempts + 1;

  if (failedAttempts < MAX_ATTEMPTS_BEFORE_LOCKOUT) {
    return {...state, failedAttempts, lockedUntil: null};
  }

  return {
    failedAttempts: 0,
    lockoutLevel: state.lockoutLevel + 1,
    lockedUntil: now + lockoutDurationMs(state.lockoutLevel),
  };
}

/** Sukces kasuje zarówno licznik prób, jak i narastanie blokady. */
export function registerSuccessfulAttempt(): PinAttemptState {
  return initialPinAttemptState;
}

export function isSessionValid(
  unlockedAt: number | null,
  now: number,
  ttlMs: number = SESSION_TTL_MS,
): boolean {
  if (unlockedAt === null) {
    return false;
  }
  if (unlockedAt > now) {
    return false;
  }
  return now - unlockedAt < ttlMs;
}
