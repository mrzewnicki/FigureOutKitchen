/**
 * Dopasowanie fraz potwierdzenia / anulowania w dialogu głosowym.
 * Lekka normalizacja pod STT (interpunkcja, wielkość liter) —
 * bez pełnej normalizacji wyszukiwania z §11.
 */

const CONFIRM_PHRASES = ['tak', 'potwierdzam'] as const;
const CANCEL_PHRASES = ['nie', 'anuluj'] as const;

/** Usuwa końcową interpunkcję / wielokropek typowy dla STT. */
const TRAILING_PUNCTUATION = /[\s.,;:!?…]+$/u;

/**
 * Normalizuje transkrypt do porównania z frazami potwierdzenia.
 */
export function normalizeTranscript(text: string): string {
  return text.trim().toLowerCase().replace(TRAILING_PUNCTUATION, '').trim();
}

/**
 * Czy znormalizowany tekst to fraza albo prosty prefiks („tak,”, „tak proszę”).
 */
function matchesPhrase(
  normalized: string,
  phrase: string,
): boolean {
  if (normalized === phrase) {
    return true;
  }
  if (!normalized.startsWith(phrase)) {
    return false;
  }
  const rest = normalized.slice(phrase.length);
  // Prefiks: po frazie spacja / interpunkcja (np. „tak,”, „tak proszę”).
  return rest.length > 0 && /^[\s.,;:!?…]/u.test(rest);
}

export function isConfirmPhrase(text: string): boolean {
  const normalized = normalizeTranscript(text);
  if (normalized.length === 0) {
    return false;
  }
  return CONFIRM_PHRASES.some(phrase => matchesPhrase(normalized, phrase));
}

export function isCancelPhrase(text: string): boolean {
  const normalized = normalizeTranscript(text);
  if (normalized.length === 0) {
    return false;
  }
  return CANCEL_PHRASES.some(phrase => matchesPhrase(normalized, phrase));
}
