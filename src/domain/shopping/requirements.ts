import {ProductStock} from '../inventory/stock';
import {expandRecipe, scaleFactor} from '../recipes/expand';
import {
  BaseUnit,
  CanonicalQuantity,
  Id,
  Product,
  Quantity,
  Recipe,
  ShoppingSourceKind,
} from '../types';
import {QUANTITY_EPSILON} from '../units/constants';
import {convert, scaleQuantity, toCanonical} from '../units/convert';

/**
 * Braki wobec stanu spiżarni dla wybranych przepisów. To uproszczona prognoza
 * z docs/04-domain-algorithms.md §7: bez kalendarza, ale z tą samą zasadą —
 * przepisy zdejmują ze wspólnego zapasu **po kolei**, więc dwa dania po dwie
 * bułki przy dwóch bułkach w domu dają brak dwóch, nie czterech.
 *
 * Rezerwa „Zawsze gotowy" (§8) liczona jest po planie, żeby plan miał
 * pierwszeństwo.
 */

export interface RecipeSelection {
  recipe: Recipe;
  servings?: number;
}

export interface RequirementSource {
  kind: ShoppingSourceKind;
  recipeId: Id;
  recipeName: string;
  /** Część brakującej ilości wynikająca z tego przepisu. */
  shortage: CanonicalQuantity;
}

export interface ProductRequirement {
  productId: Id;
  productName?: string;
  shortage: CanonicalQuantity;
  sources: RequirementSource[];
}

export interface UnresolvedRequirement {
  recipeId: Id;
  recipeName: string;
  ingredientId: Id;
  label?: string;
  quantity: Quantity;
  reason: 'no_product' | 'no_conversion' | 'unknown_product';
}

export interface RequirementsContext {
  recipeById: (id: Id) => Recipe | undefined;
  productById: (id: Id) => Product | undefined;
  stockOf: (productId: Id) => ProductStock | undefined;
}

export interface RequirementsInput {
  selections: readonly RecipeSelection[];
  /** Przepisy „Zawsze gotowy" — sprawdzane na jedną porcję po planie. */
  alwaysReadyRecipes?: readonly Recipe[];
  context: RequirementsContext;
}

export interface RequirementsResult {
  requirements: ProductRequirement[];
  unresolved: UnresolvedRequirement[];
  /** Przepisy, których nie dało się rozwinąć — wymagają naprawy kompozycji. */
  brokenRecipeIds: Id[];
}

interface Balance {
  unit: BaseUnit;
  remaining: number;
}

export function computeRequirements(
  input: RequirementsInput,
): RequirementsResult {
  const balances = new Map<Id, Balance>();
  const requirements = new Map<Id, ProductRequirement>();
  const unresolved: UnresolvedRequirement[] = [];
  const brokenRecipeIds: Id[] = [];

  const consume = (
    recipe: Recipe,
    servings: number | undefined,
    kind: ShoppingSourceKind,
  ): void => {
    const expanded = expandRecipe(recipe, input.context.recipeById);
    if (!expanded.ok) {
      brokenRecipeIds.push(recipe.id);
      return;
    }

    const factor = scaleFactor(
      servings ?? recipe.defaultServings,
      recipe.defaultServings,
    );

    for (const ingredient of expanded.value.ingredients) {
      if (ingredient.optional) {
        continue;
      }

      const scaled = scaleQuantity(ingredient.quantity, factor);

      if (!ingredient.productId) {
        unresolved.push({
          recipeId: recipe.id,
          recipeName: recipe.name,
          ingredientId: ingredient.id,
          label: ingredient.freeText,
          quantity: scaled,
          reason: 'no_product',
        });
        continue;
      }

      const product = input.context.productById(ingredient.productId);
      if (!product) {
        unresolved.push({
          recipeId: recipe.id,
          recipeName: recipe.name,
          ingredientId: ingredient.id,
          quantity: scaled,
          reason: 'unknown_product',
        });
        continue;
      }

      const balance = balanceFor(
        balances,
        product,
        input.context.stockOf(product.id),
        scaled,
      );

      if (!balance) {
        unresolved.push({
          recipeId: recipe.id,
          recipeName: recipe.name,
          ingredientId: ingredient.id,
          label: product.name,
          quantity: scaled,
          reason: 'no_conversion',
        });
        continue;
      }

      const need = toCanonical(scaled, product.measurement);
      if (!need.ok) {
        unresolved.push({
          recipeId: recipe.id,
          recipeName: recipe.name,
          ingredientId: ingredient.id,
          label: product.name,
          quantity: scaled,
          reason: 'no_conversion',
        });
        continue;
      }

      const needInBalanceUnit =
        need.value.unit === balance.unit
          ? need.value.amount
          : convertAmount(need.value, balance.unit, product);

      if (needInBalanceUnit === undefined) {
        unresolved.push({
          recipeId: recipe.id,
          recipeName: recipe.name,
          ingredientId: ingredient.id,
          label: product.name,
          quantity: scaled,
          reason: 'no_conversion',
        });
        continue;
      }

      const used = Math.min(balance.remaining, needInBalanceUnit);
      balance.remaining -= used;
      const shortage = needInBalanceUnit - used;

      if (shortage <= QUANTITY_EPSILON) {
        continue;
      }

      addShortage(requirements, product, balance.unit, shortage, {
        kind,
        recipeId: recipe.id,
        recipeName: recipe.name,
        shortage: {amount: shortage, unit: balance.unit},
      });
    }
  };

  for (const selection of input.selections) {
    consume(selection.recipe, selection.servings, 'meal');
  }

  for (const recipe of input.alwaysReadyRecipes ?? []) {
    consume(recipe, 1, 'always_ready');
  }

  return {
    requirements: [...requirements.values()],
    unresolved,
    brokenRecipeIds,
  };
}

function balanceFor(
  balances: Map<Id, Balance>,
  product: Product,
  stock: ProductStock | undefined,
  needQuantity: Quantity,
): Balance | undefined {
  const existing = balances.get(product.id);
  if (existing) {
    return existing;
  }

  if (stock) {
    const created = {unit: stock.canonical.unit, remaining: stock.canonical.amount};
    balances.set(product.id, created);
    return created;
  }

  // Bez stanu w spiżarni jednostkę rozliczeniową narzuca składnik.
  const need = toCanonical(needQuantity, product.measurement);
  if (!need.ok) {
    return undefined;
  }

  const created = {unit: need.value.unit, remaining: 0};
  balances.set(product.id, created);
  return created;
}

function convertAmount(
  from: CanonicalQuantity,
  to: BaseUnit,
  product: Product,
): number | undefined {
  const converted = convert(from, to, product.measurement);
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
