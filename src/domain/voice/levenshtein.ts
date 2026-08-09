/** Odległość edycyjna (Levenshtein) między dwoma napisami. */
export function levenshtein(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  if (a.length === 0) {
    return b.length;
  }
  if (b.length === 0) {
    return a.length;
  }

  const previous = Array.from({length: b.length + 1}, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    let previousDiagonal = previous[0] ?? 0;
    previous[0] = i;

    for (let j = 1; j <= b.length; j += 1) {
      const nextDiagonal = previous[j] ?? 0;
      const substitutionCost = a[i - 1] === b[j - 1] ? 0 : 1;
      previous[j] = Math.min(
        (previous[j] ?? Number.MAX_SAFE_INTEGER) + 1,
        (previous[j - 1] ?? Number.MAX_SAFE_INTEGER) + 1,
        previousDiagonal + substitutionCost,
      );
      previousDiagonal = nextDiagonal;
    }
  }

  return previous[b.length] ?? Math.max(a.length, b.length);
}
