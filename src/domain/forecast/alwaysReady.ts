import {expandRecipe, scaleFactor} from '../recipes/expand';
import {
  ProductRequirement,
  RequirementSource,
} from '../shopping/requirements';
import {
  BaseUnit,
  CanonicalQuantity,
  Id,
  Product,
  Recipe,
} from '../types';
import {QUANTITY_EPSILON} from '../units/constants';
import {convert, scaleQuantity, toCanonical} from '../units/convert';

/**
 * Rezerwa „Zawsze gotowy" — docs/04-domain-algorithms.md §8.
 *
 * Liczona **po** prognozie (§7), żeby plan miał pierwszeństwo do zapasu.
 * Dla każdego przepisu z `isAlwaysReady` sprawdzamy składniki na 1 porcję
 * względem bilansu pozostałego po symulacji planu.
 */

export interface AlwaysReadyContext {
  recipeById: (id: Id) => Recipe | undefined;
  productById: (id: Id) => Product | undefined;
}

export interface AlwaysReadyInput {
  /** Przepisy oznaczone „Zawsze gotowy" (lub pełna lista — filtrujemy sami). */
  recipes: readonly Recipe[];
  /**
   * Bilans po prognozie: `forecast(...).finalBalances`.
   * Brak wpisu = 0 w jednostce pierwszego zapotrzebowania.
   */
  balancesAfterForecast: Map<Id, CanonicalQuantity>;
  context: AlwaysReadyContext;
}

export interface AlwaysReadyResult {
  requirements: ProductRequirement[];
}

interface MutableBalance {
  unit: BaseUnit;
  remaining: number;
}

export function alwaysReadyRequirements(
  input: AlwaysReadyInput,
): AlwaysReadyResult {
  const balances = cloneBalances(input.balancesAfterForecast);
  const requirements = new Map<Id, ProductRequirement>();

  for (const recipe of input.recipes) {
    if (!recipe.isAlwaysReady) {
      continue;
    }

    const expanded = expandRecipe(recipe, input.context.recipeById);
    if (!expanded.ok) {
      continue;
    }

    // Rezerwa zawsze na jedną porcję, niezależnie od defaultServings.
    const factor = scaleFactor(1, recipe.defaultServings);

    for (const ingredient of expanded.value.ingredients) {
      if (ingredient.optional || !ingredient.productId) {
        continue;
      }

      const product = input.context.productById(ingredient.productId);
      if (!product) {
        continue;
      }

      const scaled = scaleQuantity(ingredient.quantity, factor);
      const need = toCanonical(scaled, product.measurement);
      if (!need.ok) {
        continue;
      }

      const balance = balanceFor(balances, product, need.value);
      const needAmount = amountInBalanceUnit(
        need.value,
        balance.unit,
        product,
      );
      if (needAmount === undefined) {
        continue;
      }

      const used = Math.min(balance.remaining, needAmount);
      balance.remaining -= used;
      const shortage = needAmount - used;

      if (shortage <= QUANTITY_EPSILON) {
        continue;
      }

      addShortage(requirements, product, balance.unit, shortage, {
        kind: 'always_ready',
        recipeId: recipe.id,
        recipeName: recipe.name,
        shortage: {amount: shortage, unit: balance.unit},
      });
    }
  }

  return {requirements: [...requirements.values()]};
}

function cloneBalances(
  source: Map<Id, CanonicalQuantity>,
): Map<Id, MutableBalance> {
  const result = new Map<Id, MutableBalance>();
  for (const [productId, quantity] of source) {
    result.set(productId, {
      unit: quantity.unit,
      remaining: quantity.amount,
    });
  }
  return result;
}

function balanceFor(
  balances: Map<Id, MutableBalance>,
  product: Product,
  need: CanonicalQuantity,
): MutableBalance {
  const existing = balances.get(product.id);
  if (existing) {
    return existing;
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
  requirements: Map<Id, ProductRequirement>,
  product: Product,
  unit: BaseUnit,
  shortage: number,
  source: RequirementSource,
): void {
  const existing = requirements.get(product.id);

  if (!existing) {
    requirements.set(product.id, {
      productId: product.id,
      productName: product.name,
      shortage: {amount: shortage, unit},
      sources: [source],
    });
    return;
  }

  existing.shortage = {
    amount: existing.shortage.amount + shortage,
    unit: existing.shortage.unit,
  };

  const sameSource = existing.sources.find(
    candidate =>
      candidate.recipeId === source.recipeId && candidate.kind === source.kind,
  );

  if (sameSource) {
    sameSource.shortage = {
      amount: sameSource.shortage.amount + source.shortage.amount,
      unit: sameSource.shortage.unit,
    };
  } else {
    existing.sources.push(source);
  }
}

/** Pomocnicze — gdy nie ma prognozy, budujemy bilans wprost ze stanu. */
export function balancesFromStock(
  stockOf: (productId: Id) => {canonical: CanonicalQuantity} | undefined,
  productIds: readonly Id[],
): Map<Id, CanonicalQuantity> {
  const result = new Map<Id, CanonicalQuantity>();
  for (const productId of productIds) {
    const stock = stockOf(productId);
    if (stock) {
      result.set(productId, {...stock.canonical});
    }
  }
  return result;
}