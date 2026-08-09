import type {VoiceScreenId} from './types';

/**
 * Frazy polskie (już po `normalize`) → nazwy tras.
 * Aktualizować przy dodaniu ekranu obsługiwanego głosem.
 */
const NAVIGATION_PHRASES: ReadonlyArray<{
  phrases: readonly string[];
  route: VoiceScreenId;
}> = [
  {
    phrases: ['lodowka', 'lodowke', 'spizarnia', 'spizarnie', 'produkty'],
    route: 'Pantry.List',
  },
  {
    phrases: ['przepisy'],
    route: 'Recipes.List',
  },
  {
    phrases: ['znajdz przepis', 'co ugotowac', 'co moge ugotowac'],
    route: 'Recipes.Find',
  },
  {
    phrases: ['kalendarz', 'plan'],
    route: 'Calendar.Week',
  },
  {
    phrases: ['lista zakupow', 'liste zakupow'],
    route: 'Shopping.Lists',
  },
  {
    phrases: ['zakupy'],
    route: 'Shopping.Lists',
  },
  {
    phrases: ['kuchnia', 'kuchnie', 'sprzet'],
    route: 'Equipment.List',
  },
  {
    phrases: ['kalkulator', 'kalkulatory'],
    route: 'Calculators.Home',
  },
  {
    phrases: ['ustawienia'],
    route: 'Settings.Home',
  },
];

/**
 * Dopasowuje znormalizowany tekst (frazę ekranu) do trasy.
 * Preferuje najdłuższą pasującą frazę.
 */
export function resolveNavigationTarget(
  normalizedText: string,
): VoiceScreenId | undefined {
  const text = normalizedText.trim();
  if (text.length === 0) {
    return undefined;
  }

  let best: {route: VoiceScreenId; length: number} | undefined;
  for (const entry of NAVIGATION_PHRASES) {
    for (const phrase of entry.phrases) {
      if (text === phrase || text.endsWith(` ${phrase}`)) {
        if (!best || phrase.length > best.length) {
          best = {route: entry.route, length: phrase.length};
        }
      }
    }
  }
  return best?.route;
}
