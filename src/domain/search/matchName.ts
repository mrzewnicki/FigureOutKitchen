import {
  FUZZY_MAX_DISTANCE,
  FUZZY_MIN_WORD_LENGTH,
  MATCH_KIND_RANK,
} from './constants';
import {levenshteinWithin} from './levenshtein';
import {normalize, tokenize} from './normalize';

export type MatchKind = keyof typeof MATCH_KIND_RANK;

export interface NameMatch<T> {
  item: T;
  kind: MatchKind;
  /** Trafiony wariant nazwy — nazwa główna albo alias. */
  matchedOn: string;
}

/**
 * Kolejność dopasowania wg docs/04-domain-algorithms.md §11:
 * dokładne → prefiks → zawieranie → literówka.
 */
function matchKind(query: string, haystack: string): MatchKind | undefined {
  if (haystack === query) {
    return 'exact';
  }
  if (haystack.startsWith(query)) {
    return 'prefix';
  }
  if (haystack.includes(query)) {
    return 'contains';
  }

  const queryTokens = query.split(' ');
  const haystackTokens = haystack.split(' ');

  if (
    queryTokens.length > 1 &&
    queryTokens.every(token => haystack.includes(token))
  ) {
    return 'contains';
  }

  if (query.length < FUZZY_MIN_WORD_LENGTH) {
    return undefined;
  }

  if (levenshteinWithin(query, haystack, FUZZY_MAX_DISTANCE)) {
    return 'fuzzy';
  }

  const hasSimilarWord = haystackTokens.some(
    token =>
      token.length >= FUZZY_MIN_WORD_LENGTH &&
      levenshteinWithin(query, token, FUZZY_MAX_DISTANCE),
  );

  return hasSimilarWord ? 'fuzzy' : undefined;
}

/**
 * Dopasowuje zapytanie do listy elementów. `variants` zwraca wszystkie nazwy,
 * pod którymi element może być znany (nazwa główna i aliasy) — już
 * znormalizowane albo nie, funkcja normalizuje sama.
 */
export function matchByName<T>(
  query: string,
  items: readonly T[],
  variants: (item: T) => readonly string[],
): NameMatch<T>[] {
  const normalizedQuery = normalize(query);
  if (normalizedQuery.length === 0) {
    return [];
  }

  const matches: NameMatch<T>[] = [];

  for (const item of items) {
    let best: NameMatch<T> | undefined;

    for (const variant of variants(item)) {
      const haystack = normalize(variant);
      if (haystack.length === 0) {
        continue;
      }

      const kind = matchKind(normalizedQuery, haystack);
      if (!kind) {
        continue;
      }

      if (
        !best ||
        MATCH_KIND_RANK[kind] < MATCH_KIND_RANK[best.kind] ||
        (MATCH_KIND_RANK[kind] === MATCH_KIND_RANK[best.kind] &&
          haystack.length < best.matchedOn.length)
      ) {
        best = {item, kind, matchedOn: haystack};
      }
    }

    if (best) {
      matches.push(best);
    }
  }

  return matches.sort((left, right) => {
    const byKind =
      MATCH_KIND_RANK[left.kind] - MATCH_KIND_RANK[right.kind];
    if (byKind !== 0) {
      return byKind;
    }
    const byLength = left.matchedOn.length - right.matchedOn.length;
    if (byLength !== 0) {
      return byLength;
    }
    return left.matchedOn.localeCompare(right.matchedOn);
  });
}

export {normalize, tokenize};
