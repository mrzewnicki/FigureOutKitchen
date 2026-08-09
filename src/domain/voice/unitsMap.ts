import type {Unit} from '../types';

/**
 * Synonimy jednostek w komendach głosowych → `Unit`
 * (docs/06-features/10-voice-assistant.md).
 */
const UNIT_SYNONYMS: Readonly<Record<string, Unit>> = {
  mg: 'mg',
  miligram: 'mg',
  miligramy: 'mg',
  miligramow: 'mg',
  g: 'g',
  gram: 'g',
  gramy: 'g',
  gramow: 'g',
  kg: 'kg',
  kilogram: 'kg',
  kilogramy: 'kg',
  kilogramow: 'kg',
  kilo: 'kg',
  ml: 'ml',
  mililitr: 'ml',
  mililitry: 'ml',
  mililitrow: 'ml',
  l: 'l',
  litr: 'l',
  litry: 'l',
  litrow: 'l',
  litra: 'l',
  piece: 'piece',
  szt: 'piece',
  sztuka: 'piece',
  sztuki: 'piece',
  sztuk: 'piece',
  package: 'package',
  opakowanie: 'package',
  opakowania: 'package',
  opakowan: 'package',
  opak: 'package',
  paczka: 'package',
  paczki: 'package',
  paczek: 'package',
};

/** Rozpoznaje jednostkę z pojedynczego znormalizowanego tokenu. */
export function resolveUnit(token: string): Unit | undefined {
  return UNIT_SYNONYMS[token];
}
