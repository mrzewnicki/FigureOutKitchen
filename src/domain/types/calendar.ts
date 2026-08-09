import {Id, IsoDate, Quantity} from './common';

export type PlannedMealStatus = 'planned' | 'cooked' | 'skipped';

export type PlannedMealEntryType = 'recipe' | 'product';

export interface PlannedMealEntry {
  id: Id;
  type: PlannedMealEntryType;
  /** `recipeId` albo `productId`. */
  refId: Id;
  servings?: number;
  quantity?: Quantity;
  /** Porcja przeniesiona z innego posiłku — nie generuje zapotrzebowania. */
  fromLeftoverOfMealId?: Id;
}

export interface PlannedMeal {
  id: Id;
  date: IsoDate;
  slotIndex: number;
  entries: PlannedMealEntry[];
  status: PlannedMealStatus;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

export type PlannedMealDraft = Omit<
  PlannedMeal,
  'id' | 'createdAt' | 'updatedAt' | 'schemaVersion'
>;
