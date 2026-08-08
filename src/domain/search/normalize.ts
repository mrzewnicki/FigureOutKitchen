/**
 * Normalizacja tekstu do wyszukiwania i rozpoznawania mowy
 * (docs/04-domain-algorithms.md §11).
 *
 * `ł` i `ą` nie rozkładają się przez NFD na literę bazową i znak diakrytyczny,
 * dlatego polskie znaki mapujemy jawnie, a NFD zostaje dla pozostałych
 * alfabetów (np. `é` w nazwach obcych produktów).
 */

const POLISH_DIACRITICS: Readonly<Record<string, string>> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
};

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, character => POLISH_DIACRITICS[character] ?? character)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function tokenize(text: string): string[] {
  const normalized = normalize(text);
  return normalized.length === 0 ? [] : normalized.split(' ');
}
