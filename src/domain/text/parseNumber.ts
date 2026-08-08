/**
 * Zamiana tekstu z pola formularza na liczbę.
 *
 * Polska klawiatura numeryczna daje przecinek, a użytkownicy wpisują też spacje
 * jako separator tysięcy. Akceptujemy oba zapisy, ale nie zgadujemy — tekst
 * niejednoznaczny („1,5,5") odrzucamy, zamiast wybierać za użytkownika.
 */
export function parseDecimal(input: string): number | undefined {
  const cleaned = input.replace(/\s/g, '').replace(',', '.');

  if (cleaned.length === 0) {
    return undefined;
  }
  if (!/^-?\d*\.?\d*$/.test(cleaned)) {
    return undefined;
  }
  if (cleaned === '.' || cleaned === '-' || cleaned === '-.') {
    return undefined;
  }

  const value = Number(cleaned);
  return Number.isFinite(value) ? value : undefined;
}

/** Zapis liczby do pola edycji — przecinek, bez zbędnych zer. */
export function formatDecimalInput(value: number): string {
  if (!Number.isFinite(value)) {
    return '';
  }
  return String(Math.round(value * 1000) / 1000).replace('.', ',');
}
