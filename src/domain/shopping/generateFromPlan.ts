import {ForecastResult, ProductShortage} from '../forecast/forecast';
import {AlwaysReadyResult} from '../forecast/alwaysReady';
import {
  Id,
  PlannedMeal,
  Product,
  ShoppingListItem,
} from '../types';
import {roundUpToPurchasable} from './purchasable';
import {ProductRequirement} from './requirements';
import {buildShoppingItems, sortByCategory} from './buildList';

/**
 * Lista zakupów z zakresu dat — docs/04-domain-algorithms.md §9.
 * Agreguje braki z prognozy (§7) i rezerwę „Zawsze gotowy" (§8).
 */

export interface GenerateFromPlanInput {
  forecast: ForecastResult;
  alwaysReady: AlwaysReadyResult;
  plannedMeals: readonly PlannedMeal[];
  productById: (id: Id) => Product | undefined;
  mealLabel: (mealId: Id) => string;
  nextId: () => Id;
}

export function generateShoppingItemsFromPlan(
  input: GenerateFromPlanInput,
): ShoppingListItem[] {
  const requirements: ProductRequirement[] = [
    ...shortagesToRequirements(input.forecast.shortages, input.mealLabel),
    ...input.alwaysReady.requirements,
  ];

  const merged = mergeRequirements(requirements);

  return buildShoppingItems({
    requirements: {
      requirements: merged,
      unresolved: [],
      brokenRecipeIds: [],
    },
    productById: input.productById,
    nextId: input.nextId,
  });
}

export interface RegeneratePreview {
  added: ShoppingListItem[];
  removed: ShoppingListItem[];
  keptManual: ShoppingListItem[];
  keptChecked: number;
}

/**
 * Regeneracja: zachowuje pozycje ręczne/głosowe oraz stan odznaczeń
 * dla pozycji z tym samym productId (lub freeText).
 */
export function mergeRegeneratedItems(
  existing: readonly ShoppingListItem[],
  generated: readonly ShoppingListItem[],
): {items: ShoppingListItem[]; preview: RegeneratePreview} {
  const manual = existing.filter(item =>
    item.sources.every(
      source => source.kind === 'manual' || source.kind === 'voice',
    ),
  );

  const previousByKey = new Map(
    existing.map(item => [itemKey(item), item] as const),
  );

  const nextGenerated = generated.map(item => {
    const previous = previousByKey.get(itemKey(item));
    if (!previous) {
      return item;
    }
    return {...item, id: previous.id, isChecked: previous.isChecked};
  });

  const generatedKeys = new Set(nextGenerated.map(itemKey));
  const removed = existing.filter(
    item =>
      !manual.some(candidate => candidate.id === item.id) &&
      !generatedKeys.has(itemKey(item)),
  );

  const added = nextGenerated.filter(item => !previousByKey.has(itemKey(item)));
  const keptChecked = nextGenerated.filter(item => item.isChecked).length;

  const items = sortByCategory([...nextGenerated, ...manual]);

  return {
    items,
    preview: {
      added,
      removed,
      keptManual: [...manual],
      keptChecked,
    },
  };
}

function shortagesToRequirements(
  shortages: Map<Id, ProductShortage>,
  mealLabel: (mealId: Id) => string,
): ProductRequirement[] {
  return [...shortages.values()].map(shortage => ({
    productId: shortage.productId,
    productName: shortage.productName,
    shortage: shortage.total,
    sources: shortage.perMeal.map(part => ({
      kind: 'meal' as const,
      recipeId: part.mealId,
      recipeName: mealLabel(part.mealId),
      shortage: part.short,
    })),
  }));
}

function mergeRequirements(
  requirements: readonly ProductRequirement[],
): ProductRequirement[] {
  const byProduct = new Map<Id, ProductRequirement>();

  for (const requirement of requirements) {
    const existing = byProduct.get(requirement.productId);
    if (!existing) {
      byProduct.set(requirement.productId, {
        ...requirement,
        sources: [...requirement.sources],
      });
      continue;
    }

    existing.shortage = {
      amount: existing.shortage.amount + requirement.shortage.amount,
      unit: existing.shortage.unit,
    };
    existing.sources.push(...requirement.sources);
  }

  return [...byProduct.values()];
}

function itemKey(item: ShoppingListItem): string {
  return item.productId
    ? `p:${item.productId}`
    : `t:${item.freeText?.trim().toLowerCase() ?? ''}`;
}

/** Czy lista jest nieaktualna względem planu (zmiana po generatedAt). */
export function isShoppingListStale(
  generatedAt: Date | undefined,
  planUpdatedAt: Date | undefined,
): boolean {
  if (!generatedAt || !planUpdatedAt) {
    return false;
  }
  return planUpdatedAt.getTime() > generatedAt.getTime();
}

export function purchasableOrRaw(
  shortage: ProductRequirement['shortage'],
  product: Product,
) {
  return roundUpToPurchasable(shortage, product.measurement);
}
