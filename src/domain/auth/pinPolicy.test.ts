import {sha256} from 'js-sha256';

import {
  LOCKOUT_STEPS_MS,
  MAX_ATTEMPTS_BEFORE_LOCKOUT,
  PinAttemptState,
  SESSION_TTL_MS,
  initialPinAttemptState,
  isLockedOut,
  isPinFormatValid,
  isSessionValid,
  lockoutDurationMs,
  lockoutRemainingMs,
  registerFailedAttempt,
  registerSuccessfulAttempt,
  remainingAttempts,
  hashPin,
  verifyPin,
} from './pinPolicy';

const NOW = 1_700_000_000_000;
const VALID_PIN = '8138';
const VALID_HASH = sha256(VALID_PIN);

function failTimes(times: number, from = initialPinAttemptState, now = NOW) {
  let state: PinAttemptState = from;
  for (let i = 0; i < times; i += 1) {
    state = registerFailedAttempt(state, now);
  }
  return state;
}

describe('isPinFormatValid', () => {
  it.each([
    ['8138', true],
    ['0000', true],
    ['813', false],
    ['81388', false],
    ['81a8', false],
    ['', false],
    [' 813', false],
  ])('%s -> %s', (pin, expected) => {
    expect(isPinFormatValid(pin)).toBe(expected);
  });
});

describe('verifyPin', () => {
  it('przyjmuje poprawny kod', () => {
    expect(verifyPin(VALID_PIN, VALID_HASH)).toBe(true);
  });

  it('hashPin zwraca sha256 dla poprawnego formatu', () => {
    expect(hashPin(VALID_PIN)).toBe(VALID_HASH);
    expect(hashPin('813')).toBeUndefined();
  });

  it('odrzuca błędny kod', () => {
    expect(verifyPin('1234', VALID_HASH)).toBe(false);
  });

  it('akceptuje hash zapisany wielkimi literami', () => {
    expect(verifyPin(VALID_PIN, VALID_HASH.toUpperCase())).toBe(true);
  });

  it('odrzuca wszystko, gdy hash nie jest skonfigurowany', () => {
    expect(verifyPin(VALID_PIN, '')).toBe(false);
  });

  it('odrzuca kod o złym formacie bez liczenia hasha', () => {
    expect(verifyPin('81', VALID_HASH)).toBe(false);
  });
});

describe('licznik prób', () => {
  it('nie blokuje przed osiągnięciem limitu', () => {
    const state = failTimes(MAX_ATTEMPTS_BEFORE_LOCKOUT - 1);

    expect(isLockedOut(state, NOW)).toBe(false);
    expect(remainingAttempts(state)).toBe(1);
  });

  it('blokuje po osiągnięciu limitu na pierwszy próg czasowy', () => {
    const state = failTimes(MAX_ATTEMPTS_BEFORE_LOCKOUT);

    expect(isLockedOut(state, NOW)).toBe(true);
    expect(lockoutRemainingMs(state, NOW)).toBe(LOCKOUT_STEPS_MS[0]);
  });

  it('wydłuża blokadę przy kolejnych seriach', () => {
    const first = failTimes(MAX_ATTEMPTS_BEFORE_LOCKOUT);
    const second = failTimes(MAX_ATTEMPTS_BEFORE_LOCKOUT, first);
    const third = failTimes(MAX_ATTEMPTS_BEFORE_LOCKOUT, second);

    expect(lockoutRemainingMs(second, NOW)).toBe(LOCKOUT_STEPS_MS[1]);
    expect(lockoutRemainingMs(third, NOW)).toBe(LOCKOUT_STEPS_MS[2]);
  });

  it('utrzymuje najdłuższą blokadę po wyczerpaniu progów', () => {
    expect(lockoutDurationMs(99)).toBe(
      LOCKOUT_STEPS_MS[LOCKOUT_STEPS_MS.length - 1],
    );
  });

  it('zwalnia blokadę po upływie czasu', () => {
    const state = failTimes(MAX_ATTEMPTS_BEFORE_LOCKOUT);
    const after = NOW + LOCKOUT_STEPS_MS[0] + 1;

    expect(isLockedOut(state, after)).toBe(false);
    expect(lockoutRemainingMs(state, after)).toBe(0);
  });

  it('sukces zeruje licznik i narastanie blokady', () => {
    expect(registerSuccessfulAttempt()).toEqual(initialPinAttemptState);
  });
});

describe('isSessionValid', () => {
  it('odrzuca brak sesji', () => {
    expect(isSessionValid(null, NOW)).toBe(false);
  });

  it('przyjmuje świeżą sesję', () => {
    expect(isSessionValid(NOW - 1000, NOW)).toBe(true);
  });

  it('odrzuca sesję po wygaśnięciu', () => {
    expect(isSessionValid(NOW - SESSION_TTL_MS - 1, NOW)).toBe(false);
  });

  it('odrzuca sesję z przyszłości (cofnięty zegar urządzenia)', () => {
    expect(isSessionValid(NOW + 10_000, NOW)).toBe(false);
  });
});
