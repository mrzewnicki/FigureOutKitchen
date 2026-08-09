import * as searchText from '../search/normalize';
import type {Product} from '../types';
import {levenshtein} from './levenshtein';

const FUZZY_MAX_DISTANCE = 2;
const FUZZY_MIN_WORD_LENGTH = 5;

function variantMatches(query: string, variant: string): boolean {
  if (variant.length === 0) {
    return false;
  }
  if (variant === query) {
    return true;
  }
  if (variant.startsWith(query) || variant.includes(query)) {
    return true;
  }

  if (
    query.length >= FUZZY_MIN_WORD_LENGTH &&
    levenshtein(query, variant) <= FUZZY_MAX_DISTANCE
  ) {
    return true;
  }

  const variantTokens = variant.split(' ');
  return variantTokens.some(
    token =>
      token.length >= FUZZY_MIN_WORD_LENGTH &&
      query.length >= FUZZY_MIN_WORD_LENGTH &&
      levenshtein(query, token) <= FUZZY_MAX_DISTANCE,
  );
}

/**
 * Dopasowuje frazę produktu do katalogu po `nameNormalized` i aliasach.
 * Tolerancja literówek: Levenshtein ≤ 2 dla słów ≥ 5 znaków.
 */
export function matchProduct(
  query: string,
  products: readonly Product[],
): {matches: Product[]} {
  const normalizedQuery = searchText.normalize(query);
  if (normalizedQuery.length === 0) {
    return {matches: []};
  }

  const matches: Product[] = [];

  for (const product of products) {
    const variants = [
      product.nameNormalized,
      ...product.aliases.map(alias => searchText.normalize(alias)),
    ];

    if (variants.some(variant => variantMatches(normalizedQuery, variant))) {
      matches.push(product);
    }
  }

  return {matches};
}
