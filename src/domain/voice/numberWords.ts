/**
 * Polskie liczebniki słowne i cyfrowe używane w komendach głosowych
 * (docs/06-features/10-voice-assistant.md).
 */

const NUMBER_WORDS: Readonly<Record<string, number>> = {
  zero: 0,
  pol: 0.5,
  polowa: 0.5,
  jeden: 1,
  jedna: 1,
  jedno: 1,
  jedyna: 1,
  poltora: 1.5,
  poltorej: 1.5,
  dwa: 2,
  dwie: 2,
  dwoch: 2,
  trzech: 3,
  trzy: 3,
  cztery: 4,
  czterech: 4,
  piec: 5,
  pieciu: 5,
  szesc: 6,
  szesciu: 6,
  siedem: 7,
  siedmiu: 7,
  osiem: 8,
  osm: 8,
  osmiu: 8,
  dziewiec: 9,
  dziewieciu: 9,
  dziesiec: 10,
  dziesieciu: 10,
  jedenascie: 11,
  dwanascie: 12,
  trzynascie: 13,
  czternascie: 14,
  pietnascie: 15,
  szesnascie: 16,
  siedemnascie: 17,
  osiemnascie: 18,
  dziewietnascie: 19,
  dwadziescia: 20,
  trzydziesci: 30,
  czterdziesci: 40,
  piecdziesiat: 50,
  sto: 100,
};

export interface ParsedNumberPhrase {
  value: number;
  /** Ile tokenów z początku listy zużyto. */
  consumed: number;
}

/**
 * Parsuje liczbę z początku listy tokenów (już znormalizowanych).
 * Obsługuje cyfry oraz formy słowne („dwa", „pół", „półtora").
 */
export function parseNumberPhrase(
  tokens: readonly string[],
): ParsedNumberPhrase | undefined {
  if (tokens.length === 0) {
    return undefined;
  }

  const first = tokens[0];
  if (first === undefined) {
    return undefined;
  }

  if (/^\d+$/.test(first)) {
    return {value: Number(first), consumed: 1};
  }

  const wordValue = NUMBER_WORDS[first];
  if (wordValue !== undefined) {
    return {value: wordValue, consumed: 1};
  }

  return undefined;
}
