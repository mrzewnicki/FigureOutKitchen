import {CanonicalQuantity, Id, IsoDate, Quantity} from './common';
import {ProductCategory} from './product';

export type ShoppingListStatus = 'draft' | 'shopping' | 'done';

export type ShoppingGrouping = 'by_category' | 'by_meal';

export type ShoppingSourceKind = 'meal' | 'always_ready' | 'manual' | 'voice';

/**
 * Źródło pozycji jest podstawą grupowania „po daniach" i informacji, dlaczego
 * coś jest na liście (docs/06-features/06-shopping.md).
 */
export interface ShoppingItemSource {
  kind: ShoppingSourceKind;
  refId?: Id;
  label?: string;
  quantity: Quantity;
}

export interface ShoppingListItem {
  id: Id;
  productId?: Id;
  freeText?: string;
  quantity: Quantity;
  canonical: CanonicalQuantity;
  category: ProductCategory;
  sources: ShoppingItemSource[];
  isChecked: boolean;
  substitution?: {
    suggestedName: string;
    acceptedProductId?: Id;
    aiRequestId?: Id;
  };
}

export interface ShoppingList {
  id: Id;
  name: string;
  status: ShoppingListStatus;
  range?: {from: IsoDate; to: IsoDate};
  grouping: ShoppingGrouping;
  items: ShoppingListItem[];
  generatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: number;
}

export type ShoppingListDraft = Omit<
  ShoppingList,
  'id' | 'createdAt' | 'updatedAt' | 'schemaVersion'
>;
