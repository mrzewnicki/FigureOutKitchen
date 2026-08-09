/**
 * Wzorce gramatyki deterministycznej asystenta głosowego.
 * Tokeny są po `normalize()` (bez polskich znaków).
 * docs/06-features/10-voice-assistant.md
 */

export const ADD_VERBS = ['dodaj', 'wrzuc', 'kup', 'mam'] as const;

export const REMOVE_VERBS = [
  'usun',
  'zjadlem',
  'zuzylem',
  'wykorzystalem',
] as const;

export const NAVIGATE_PREFIXES: readonly (readonly string[])[] = [
  ['wlacz'],
  ['pokaz'],
  ['otworz'],
  ['przejdz', 'do'],
  ['przejdz'],
];

export const NEXT_STEP_PHRASES: readonly (readonly string[])[] = [
  ['dalej'],
  ['nastepny'],
  ['nastepny', 'krok'],
];

export const PREVIOUS_STEP_PHRASES: readonly (readonly string[])[] = [
  ['cofnij'],
  ['wstecz'],
  ['poprzedni', 'krok'],
];

export const REPEAT_STEP_PHRASES: readonly (readonly string[])[] = [
  ['powtorz'],
  ['powtorz', 'krok'],
];

export const STOP_PHRASES: readonly (readonly string[])[] = [
  ['zatrzymaj'],
  ['anuluj'],
  ['stop'],
];

export const READ_STEP_PHRASES: readonly (readonly string[])[] = [
  ['przeczytaj', 'krok'],
  ['czytaj', 'krok'],
];

export const READ_DESCRIPTION_PHRASES: readonly (readonly string[])[] = [
  ['przeczytaj', 'opis'],
  ['czytaj', 'opis'],
];

export const START_TIMER_PHRASES: readonly (readonly string[])[] = [
  ['timer'],
  ['ustaw', 'timer'],
  ['wlacz', 'timer'],
  ['start', 'timer'],
  ['odliczanie'],
];

export const FIND_RECIPE_PHRASES: readonly (readonly string[])[] = [
  ['znajdz', 'przepis'],
  ['co', 'moge', 'ugotowac'],
  ['co', 'ugotowac'],
];

export const CHECK_STOCK_PREFIXES: readonly (readonly string[])[] = [
  ['ile', 'mam'],
  ['czy', 'mam'],
];

export const MARK_PURCHASED_PREFIXES: readonly (readonly string[])[] = [
  ['wzialem'],
  ['kupilem'],
  ['mam', 'juz'],
];

export const ADD_TO_SHOPPING_SUFFIXES: readonly (readonly string[])[] = [
  ['do', 'listy', 'zakupow'],
  ['do', 'zakupow'],
];

export const REMOVE_FROM_SHOPPING_SUFFIXES: readonly (readonly string[])[] = [
  ['z', 'listy', 'zakupow'],
  ['z', 'zakupow'],
];

export const FIND_SUBSTITUTE_PREFIXES: readonly (readonly string[])[] = [
  ['zamiennik'],
  ['znajdz', 'zamiennik'],
  ['zastap'],
];

/** Czy `tokens` zaczyna się od `prefix`. */
export function startsWithPhrase(
  tokens: readonly string[],
  prefix: readonly string[],
): boolean {
  if (tokens.length < prefix.length) {
    return false;
  }
  return prefix.every((token, index) => tokens[index] === token);
}

/** Czy `tokens` kończy się na `suffix`. */
export function endsWithPhrase(
  tokens: readonly string[],
  suffix: readonly string[],
): boolean {
  if (tokens.length < suffix.length) {
    return false;
  }
  const offset = tokens.length - suffix.length;
  return suffix.every((token, index) => tokens[offset + index] === token);
}

/** Pierwszy pasujący prefiks (najdłuższy spośród kandydatów). */
export function matchLongestPrefix(
  tokens: readonly string[],
  candidates: readonly (readonly string[])[],
): readonly string[] | undefined {
  let best: readonly string[] | undefined;
  for (const candidate of candidates) {
    if (
      startsWithPhrase(tokens, candidate) &&
      (!best || candidate.length > best.length)
    ) {
      best = candidate;
    }
  }
  return best;
}

/** Pierwszy pasujący sufiks (najdłuższy spośród kandydatów). */
export function matchLongestSuffix(
  tokens: readonly string[],
  candidates: readonly (readonly string[])[],
): readonly string[] | undefined {
  let best: readonly string[] | undefined;
  for (const candidate of candidates) {
    if (
      endsWithPhrase(tokens, candidate) &&
      (!best || candidate.length > best.length)
    ) {
      best = candidate;
    }
  }
  return best;
}

/** Exact match dowolnej z fraz. */
export function matchesExactPhrase(
  tokens: readonly string[],
  phrases: readonly (readonly string[])[],
): boolean {
  return phrases.some(
    phrase =>
      phrase.length === tokens.length && startsWithPhrase(tokens, phrase),
  );
}
