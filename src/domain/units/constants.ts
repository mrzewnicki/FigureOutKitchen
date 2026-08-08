import {BaseUnit, Unit, UnitKind} from '../types';

export const ALL_UNITS: readonly Unit[] = [
  'g',
  'kg',
  'mg',
  'ml',
  'l',
  'piece',
  'package',
];

export const UNIT_KIND: Readonly<Record<Unit, UnitKind>> = {
  mg: 'mass',
  g: 'mass',
  kg: 'mass',
  ml: 'volume',
  l: 'volume',
  piece: 'count',
  package: 'package',
};

/** Mnożnik do jednostki bazowej danego rodzaju (masa → g, objętość → ml). */
export const TO_BASE: Readonly<Record<Unit, number>> = {
  mg: 0.001,
  g: 1,
  kg: 1000,
  ml: 1,
  l: 1000,
  piece: 1,
  package: 1,
};

export const BASE_UNIT_BY_KIND: Readonly<
  Record<Exclude<UnitKind, 'package'>, BaseUnit>
> = {
  mass: 'g',
  volume: 'ml',
  count: 'piece',
};

/**
 * Tolerancja porównań ilości. Konwersje przez gęstość dają wyniki
 * niewymierne, więc porównanie „czy mam dość" musi mieć zapas.
 */
export const QUANTITY_EPSILON = 1e-6;
