import {Id} from './common';

/**
 * Sprzęt jest etykietą, nie urządzeniem — nie modelujemy marek, mocy ani
 * pojemności (docs/06-features/02-kitchen-equipment.md).
 */
export type EquipmentCategory =
  | 'heat'
  | 'cooling'
  | 'mixing'
  | 'cutting'
  | 'baking'
  | 'measuring'
  | 'other';

export const EQUIPMENT_CATEGORIES: readonly EquipmentCategory[] = [
  'heat',
  'cooling',
  'mixing',
  'cutting',
  'baking',
  'measuring',
  'other',
];

export interface Equipment {
  id: Id;
  name: string;
  nameNormalized: string;
  category: EquipmentCategory;
  note?: string;
  /** Sprzęt można czasowo wyłączyć (awaria, wyjazd) bez usuwania z listy. */
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

export type EquipmentDraft = Omit<
  Equipment,
  'id' | 'nameNormalized' | 'createdAt' | 'updatedAt' | 'schemaVersion'
>;
