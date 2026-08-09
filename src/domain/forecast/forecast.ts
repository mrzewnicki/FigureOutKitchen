import {compareIsoDate} from '../date/isoDate';
import {ProductStock} from '../inventory/stock';
import {expandRecipe, scaleFactor} from '../recipes/expand';
import {
  BaseUnit,
  CanonicalQuantity,
  Id,
  IsoDate,
  PlannedMeal,
  Product,
  Quantity,
  Recipe,
} from '../types';
import {QUANTITY_EPSILON} from '../units/constants';
import {convert, scaleQuantity, toCanonical} from '../units/convert';

/**
 * Prognoza zużycia w czasie — docs/04-domain-algorithms.md §7.
 *
 * Symulacja chronologiczna (data ↑, slotIndex ↑) zdejmuje zapotrzebowanie ze
 * wspólnego bilansu. Wcześniejszy posiłek ma pierwszeństwo do zapasu.
 * Daty wcześniejsze niż `today` nie wchodzą do prognozy (planowanie wstecz
 * dozwolone, ale nie wpływa na braki ani listę zakupów).
 */

export type MealCoverageStatus = 'covered' | 'missing' | 'unknown';

export interface MealShortagePart {
  mealId: Id;
  short: CanonicalQuantity;
}

export interface ProductShortage {
  productId: Id;
  productName?: string;
  total: CanonicalQuantity;
  firstShortDate: IsoDate;
  perMeal: MealShortagePart[];
}

export interface DayEndBalance {
  date: IsoDate;
  /** Pozostały zapas na koniec dnia (jednostka kanoniczna produktu). */
  balances: Map<Id, CanonicalQuantity>;
}

export interface ForecastContext {
  recipeById: (id: Id) => Recipe | undefined;
  productById: (id: Id) => Product | undefined;
  /** Alternatywa dla `stock` — wywoływana przy pierwszym użyciu produktu. */
  stockOf?: (productId: Id) => ProductStock | undefined;
}

export interface ForecastInput {
  range: {from: IsoDate; to: IsoDate};
  /** Dzień „dziś" użytkownika — posiłki wcześniejsze są pomijane. */
  today: IsoDate;
  plannedMeals: readonly PlannedMeal[];
  /** Stan spiżarni na start symulacji. */
  stock?: Map<Id, ProductStock> | readonly ProductStock[];
  context: ForecastContext;
}

export interface ForecastResult {
  perMeal: Map<Id, MealCoverageStatus>;
  shortages: Map<Id, ProductShortage>;
  /** Snapshoty bilansu na koniec każdego dnia z co najmniej jednym posiłkiem. */
  balanceTimeline: DayEndBalance[];
  /** Bilans po przetworzeniu całego zakresu — wejście do rezerwy §8. */
  finalBalances: Map<Id, CanonicalQuantity>;
}

interface Balance {
  unit: BaseUnit;
  remaining: number;
}

interface NeedLine {
  product: Product;
  need: CanonicalQuantity;
}

export function forecast(input: ForecastInput): ForecastResult {
  const balances = initialBalances(input.stock);
  const perMeal = new Map<Id, MealCoverageStatus>();
  const shortages = new Map<Id, ProductShortage>();
  const balanceTimeline: DayEndBalance[] = [];

  const events = input.plannedMeals
    .filter(meal => isInForecastWindow(meal, input.range, input.today))
    .filter(meal => meal.status !== 'cooked' && meal.status !== 'skipped')
    .slice()
    .sort(compareMeals);

  let timelineDate: IsoDate | undefined;

  for (const meal of events) {
    if (timelineDate !== undefined && meal.date !== timelineDate) {
      balanceTimeline.push(snapshotDay(timelineDate, balances));
    }
    timelineDate = meal.date;

    const outcome = consumeMeal(meal, balances, input.context);
    perMeal.set(meal.id, outcome.status);

    for (const short of outcome.shortages) {
      addShortage(shortages, meal, short.product, short.amount, short.unit);
    }
  }

  if (timelineDate !== undefined) {
    balanceTimeline.push(snapshotDay(timelineDate, balances));
  }

  return {
    perMeal,
    shortages,
    balanceTimeline,
    finalBalances: toCanonicalMap(balances),
  };
}

function isInForecastWindow(
  meal: PlannedMeal,
  range: {from: IsoDate; to: IsoDate},
  today: IsoDate,
): boolean {
  if (compareIsoDate(meal.date, today) < 0) {
    return false;
  }
  if (compareIsoDate(meal.date, range.from) < 0) {
    return false;
  }
  if (compareIsoDate(meal.date, range.to) > 0) {
    return false;
  }
  return true;
}

function compareMeals(left: PlannedMeal, right: PlannedMeal): number {
  const byDate = compareIsoDate(left.date, right.date);
  if (byDate !== 0) {
    return byDate;
  }
  if (left.slotIndex !== right.slotIndex) {
    return left.slotIndex - right.slotIndex;
  }
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

function consumeMeal(
  meal: PlannedMeal,
  balances: Map<Id, Balance>,
  context: ForecastContext,
): {
  status: MealCoverageStatus;
  shortages: {product: Product; amount: number; unit: BaseUnit}[];
} {
  let hasUnknown = false;
  let hasMissing = false;
  const mealShortages: {product: Product; amount: number; unit: BaseUnit}[] =
    [];

  for (const entry of meal.entries) {
    if (entry.fromLeftoverOfMealId) {
      continue;
    }

    const lines = expandEntry(entry, context);
    if (lines === undefined) {
      hasUnknown = true;
      continue;
    }

    for (const line of lines) {
      if (line === 'unknown') {
        hasUnknown = true;
        continue;
      }

      const balance = balanceFor(balances, line.product, line.need, context);
      if (!balance) {
        hasUnknown = true;
        continue;
      }

      const needAmount = amountInBalanceUnit(line.need, balance.unit, line.product);
      if (needAmount === undefined) {
        hasUnknown = true;
        continue;
      }

      const used = Math.min(balance.remaining, needAmount);
      balance.remaining -= used;
      const short = needAmount - used;

      if (short > QUANTITY_EPSILON) {
        hasMissing = true;
        mealShortages.push({
          product: line.product,
          amount: short,
          unit: balance.unit,
        });
      }
    }
  }

  const status: MealCoverageStatus = hasMissing
    ? 'missing'
    : hasUnknown
      ? 'unknown'
      : 'covered';

  return {status, shortages: mealShortages};
}

type EntryLine = NeedLine | 'unknown';

function expandEntry(
  entry: PlannedMeal['entries'][number],
  context: ForecastContext,
): EntryLine[] | undefined {
  if (entry.type === 'product') {
    return expandProductEntry(entry.refId, entry.quantity, context);
  }
  return expandRecipeEntry(entry.refId, entry.servings, context);
}

function expandProductEntry(
  productId: Id,
  quantity: Quantity | undefined,
  context: ForecastContext,
): EntryLine[] | undefined {
  if (!quantity) {
    return ['unknown'];
  }

  const product = context.productById(productId);
  if (!product) {
    return ['unknown'];
  }

  const need = toCanonical(quantity, product.measurement);
  if (!need.ok) {
    return ['unknown'];
  }

  return [{product, need: need.value}];
}

function expandRecipeEntry(
  recipeId: Id,
  servings: number | undefined,
  context: ForecastContext,
): EntryLine[] | undefined {
  const recipe = context.recipeById(recipeId);
  if (!recipe) {
    return ['unknown'];
  }

  const expanded = expandRecipe(recipe, context.recipeById);
  if (!expanded.ok) {
    return ['unknown'];
  }

  const factor = scaleFactor(
    servings ?? recipe.defaultServings,
    recipe.defaultServings,
  );

  const lines: EntryLine[] = [];

  for (const ingredient of expanded.value.ingredients) {
    if (ingredient.optional) {
      continue;
    }

    const scaled = scaleQuantity(ingredient.quantity, factor);

    if (!ingredient.productId) {
      lines.push('unknown');
      continue;
    }

    const product = context.productById(ingredient.productId);
    if (!product) {
      lines.push('unknown');
      continue;
    }

    const need = toCanonical(scaled, product.measurement);
    if (!need.ok) {
      lines.push('unknown');
      continue;
    }

    lines.push({product, need: need.value});
  }

  return lines;
}

function initialBalances(stock: ForecastInput['stock']): Map<Id, Balance> {
  const balances = new Map<Id, Balance>();

  if (stock instanceof Map) {
    for (const [productId, entry] of stock) {
      balances.set(productId, {
        unit: entry.canonical.unit,
        remaining: entry.canonical.amount,
      });
    }
  } else if (stock) {
    for (const entry of stock) {
      balances.set(entry.productId, {
        unit: entry.canonical.unit,
        remaining: entry.canonical.amount,
      });
    }
  }

  return balances;
}

function balanceFor(
  balances: Map<Id, Balance>,
  product: Product,
  need: CanonicalQuantity,
  context: ForecastContext,
): Balance | undefined {
  const existing = balances.get(product.id);
  if (existing) {
    return existing;
  }

  const fromStock = context.stockOf?.(product.id);
  if (fromStock) {
    const created = {
      unit: fromStock.canonical.unit,
      remaining: fromStock.canonical.amount,
    };
    balances.set(product.id, created);
    return created;
  }

  const created = {unit: need.unit, remaining: 0};
  balances.set(product.id, created);
  return created;
}

function amountInBalanceUnit(
  need: CanonicalQuantity,
  balanceUnit: BaseUnit,
  product: Product,
): number | undefined {
  if (need.unit === balanceUnit) {
    return need.amount;
  }
  const converted = convert(need, balanceUnit, product.measurement);
  return converted.ok ? converted.value.amount : undefined;
}

function addShortage(
  shortages: Map<Id, ProductShortage>,
  meal: PlannedMeal,
  product: Product,
  amount: number,
  unit: BaseUnit,
): void {
  const existing = shortages.get(product.id);

  if (!existing) {
    shortages.set(product.id, {
      productId: product.id,
      productName: product.name,
      total: {amount, unit},
      firstShortDate: meal.date,
      perMeal: [{mealId: meal.id, short: {amount, unit}}],
    });
    return;
  }

  existing.total = {
    amount: existing.total.amount + amount,
    unit: existing.total.unit,
  };

  if (compareIsoDate(meal.date, existing.firstShortDate) < 0) {
    existing.firstShortDate = meal.date;
  }

  const sameMeal = existing.perMeal.find(part => part.mealId === meal.id);
  if (sameMeal) {
    sameMeal.short = {
      amount: sameMeal.short.amount + amount,
      unit: sameMeal.short.unit,
    };
  } else {
    existing.perMeal.push({
      mealId: meal.id,
      short: {amount, unit},
    });
  }
}

function snapshotDay(date: IsoDate, balances: Map<Id, Balance>): DayEndBalance {
  return {
    date,
    balances: toCanonicalMap(balances),
  };
}

function toCanonicalMap(balances: Map<Id, Balance>): Map<Id, CanonicalQuantity> {
  const result = new Map<Id, CanonicalQuantity>();
  for (const [productId, balance] of balances) {
    result.set(productId, {
      amount: Math.max(0, balance.remaining),
      unit: balance.unit,
    });
  }
  return result;
}
