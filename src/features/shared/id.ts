let counter = 0;

/**
 * Identyfikator dla elementów osadzonych w dokumencie (składnik, krok, pozycja
 * listy). Firestore nadaje identyfikatory tylko dokumentom, a domena nie losuje —
 * więc generujemy je tutaj. Licznik chroni przed kolizją w tej samej milisekundzie.
 */
export function createLocalId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`;
}
