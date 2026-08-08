import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RULES_DIR = join(__dirname, '..');

/**
 * UID właściciela jest wpisany na sztywno w regułach (aplikacja jednoosobowa).
 * Testy czytają go z pliku, żeby po podmianie konta nie trzeba było poprawiać
 * dwóch miejsc — i żeby literówka w regułach od razu wywaliła testy.
 */
export function readRules(fileName: string): string {
  return readFileSync(join(RULES_DIR, fileName), 'utf8');
}

export function ownerUidFrom(rules: string): string {
  const match = rules.match(/request\.auth\.uid == '([^']+)'/);
  if (!match?.[1]) {
    throw new Error('Nie znaleziono UID właściciela w regułach.');
  }
  return match[1];
}
