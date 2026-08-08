/**
 * Odległość edycyjna z limitem. Limit pozwala przerwać obliczenia wcześnie —
 * przy wyszukiwaniu interesuje nas wyłącznie odpowiedź „czy mieści się w progu",
 * a nie dokładna wartość dla bardzo różnych słów.
 */
export function levenshteinWithin(
  a: string,
  b: string,
  maxDistance: number,
): boolean {
  if (a === b) {
    return true;
  }
  if (Math.abs(a.length - b.length) > maxDistance) {
    return false;
  }

  const source = a.length >= b.length ? a : b;
  const target = a.length >= b.length ? b : a;

  let previous = Array.from({length: target.length + 1}, (_, index) => index);

  for (let i = 1; i <= source.length; i += 1) {
    const current = [i, ...new Array<number>(target.length).fill(0)];
    let rowMinimum = i;

    for (let j = 1; j <= target.length; j += 1) {
      const substitutionCost = source[i - 1] === target[j - 1] ? 0 : 1;
      const deletion = (previous[j] ?? Number.MAX_SAFE_INTEGER) + 1;
      const insertion = (current[j - 1] ?? Number.MAX_SAFE_INTEGER) + 1;
      const substitution =
        (previous[j - 1] ?? Number.MAX_SAFE_INTEGER) + substitutionCost;

      const cost = Math.min(deletion, insertion, substitution);
      current[j] = cost;
      rowMinimum = Math.min(rowMinimum, cost);
    }

    if (rowMinimum > maxDistance) {
      return false;
    }
    previous = current;
  }

  return (previous[target.length] ?? Number.MAX_SAFE_INTEGER) <= maxDistance;
}
