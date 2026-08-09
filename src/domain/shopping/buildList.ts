import {
  Id,
  Product,
  ProductCategory,
  PRODUCT_CATEGORIES,
  ShoppingItemSource,
  ShoppingListItem,
} from '../types';
import {roundUpToPurchasable} from './purchasable';
import {
  ProductRequirement,
  RequirementsResult,
  UnresolvedRequirement,
} from './requirements';

/**
 * Zamiana braków na pozycje listy zakupów (docs/04-domain-algorithms.md §9).
 * Identyfikatory pozycji dostarcza wywołujący, bo domena nie losuje — inaczej
 * ta sama lista wygenerowana dwa razy dawałaby różne dokumenty.
 */

export interface BuildListInput {
  requirements: RequirementsResult;
  productById: (id: Id) => Product | undefined;
  nextId: () => Id;
}

export function buildShoppingItems(input: BuildListInput): ShoppingListItem[] {
  const items: ShoppingListItem[] = [];

  for (const requirement of input.requirements.requirements) {
    const item = itemFromRequirement(requirement, input);
    if (item) {
      items.push(item);
    }
  }

  for (const unresolved of input.requirements.unresolved) {
    items.push(itemFromUnresolved(unresolved, input.nextId()));
  }

  return sortByCategory(items);
}

/** Kolejność jak w sklepie; w obrębie kategorii alfabetycznie po nazwie. */
export function sortByCategory(
  items: readonly ShoppingListItem[],
): ShoppingListItem[] {
  const categoryRank = new Map<ProductCategory, number>(
    PRODUCT_CATEGORIES.map((category, index) => [category, index]),
  );

  return [...items].sort((left, right) => {
    const byCategory =
      (categoryRank.get(left.category) ?? PRODUCT_CATEGORIES.length) -
      (categoryRank.get(right.category) ?? PRODUCT_CATEGORIES.length);
    if (byCategory !== 0) {
      return byCategory;
    }
    return labelOf(left).localeCompare(labelOf(right), 'pl');
  });
}

function labelOf(item: ShoppingListItem): string {
  return item.freeText ?? item.productId ?? '';
}

function itemFromRequirement(
  requirement: ProductRequirement,
  input: BuildListInput,
): ShoppingListItem | undefined {
  const product = input.productById(requirement.productId);
  if (!product) {
    return undefined;
  }

  const purchasable = roundUpToPurchasable(
    requirement.shortage,
    product.measurement,
  );

  const quantity = purchasable.ok
    ? purchasable.value.quantity
    : {amount: requirement.shortage.amount, unit: requirement.shortage.unit};
  const canonical = purchasable.ok
    ? purchasable.value.canonical
    : requirement.shortage;

  const sources: ShoppingItemSource[] = requirement.sources.map(source => ({
    kind: source.kind,
    refId: source.recipeId,
    label: source.recipeName,
    quantity: {amount: source.shortage.amount, unit: source.shortage.unit},
  }));

  return {
    id: input.nextId(),
    productId: product.id,
    quantity,
    canonical,
    category: product.category,
    sources,
    isChecked: false,
  };
}

/**
 * Składnik bez produktu trafia na listę jako tekst — po zakupach użytkownik
 * musi wskazać produkt, żeby pozycja weszła do spiżarni
 * (docs/06-features/06-shopping.md).
 */
function itemFromUnresolved(
  unresolved: UnresolvedRequirement,
  id: Id,
): ShoppingListItem {
  return {
    id,
    freeText: unresolved.label ?? unresolved.recipeName,
    quantity: unresolved.quantity,
    canonical: {amount: 0, unit: 'piece'},
    category: 'other',
    sources: [
      {
        kind: 'meal',
        refId: unresolved.recipeId,
        label: unresolved.recipeName,
        quantity: unresolved.quantity,
      },
    ],
    isChecked: false,
  };
}
