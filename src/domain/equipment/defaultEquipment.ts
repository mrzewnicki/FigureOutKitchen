import {EquipmentCategory} from '../types';

/**
 * Zestaw startowy proponowany przy pierwszym wejściu na listę sprzętu
 * (docs/06-features/02-kitchen-equipment.md). Trzymamy klucze i18n, nie polskie
 * nazwy — domena nie zna języka interfejsu.
 */
export interface DefaultEquipmentEntry {
  key: string;
  nameKey: string;
  category: EquipmentCategory;
}

export const DEFAULT_EQUIPMENT: readonly DefaultEquipmentEntry[] = [
  {key: 'stove', nameKey: 'equipment.default.stove', category: 'heat'},
  {key: 'oven', nameKey: 'equipment.default.oven', category: 'heat'},
  {key: 'microwave', nameKey: 'equipment.default.microwave', category: 'heat'},
  {key: 'kettle', nameKey: 'equipment.default.kettle', category: 'heat'},
  {key: 'blender', nameKey: 'equipment.default.blender', category: 'mixing'},
  {key: 'mixer', nameKey: 'equipment.default.mixer', category: 'mixing'},
  {key: 'pots', nameKey: 'equipment.default.pots', category: 'other'},
  {key: 'pan', nameKey: 'equipment.default.pan', category: 'other'},
  {key: 'bakingTray', nameKey: 'equipment.default.bakingTray', category: 'baking'},
  {key: 'scale', nameKey: 'equipment.default.scale', category: 'measuring'},
  {key: 'fridge', nameKey: 'equipment.default.fridge', category: 'cooling'},
  {key: 'freezer', nameKey: 'equipment.default.freezer', category: 'cooling'},
];
