import {Unit} from '../types';

export interface RecipeIngredientSnapshot {
  name: string;
  amount: number;
  unit: Unit;
  productId?: string;
}

export interface AiIngredientChange {
  name: string;
  action: 'replace' | 'reduce' | 'increase' | 'remove' | 'add';
  with?: string;
  amount?: number;
  unit?: Unit;
}

/**
 * Stosuje zmiany składników z AI do lokalnej listy (czysta funkcja).
 * Nie liczy wartości odżywczych — to robi `recipeNutrition`.
 */
export function applyAiIngredientChanges(
  ingredients: readonly RecipeIngredientSnapshot[],
  changes: readonly AiIngredientChange[],
): RecipeIngredientSnapshot[] {
  const next: RecipeIngredientSnapshot[] = ingredients.map(item => ({
    ...item,
  }));

  for (const change of changes) {
    const index = next.findIndex(
      item => item.name.toLowerCase() === change.name.toLowerCase(),
    );
    const current = index >= 0 ? next[index] : undefined;

    switch (change.action) {
      case 'remove':
        if (index >= 0) {
          next.splice(index, 1);
        }
        break;
      case 'replace':
        if (current && index >= 0) {
          next[index] = {
            name: change.with ?? change.name,
            amount: change.amount ?? current.amount,
            unit: change.unit ?? current.unit,
            productId: undefined,
          };
        }
        break;
      case 'reduce':
      case 'increase':
        if (current && index >= 0 && change.amount !== undefined) {
          next[index] = {
            name: current.name,
            amount: change.amount,
            unit: change.unit ?? current.unit,
            productId: current.productId,
          };
        }
        break;
      case 'add':
        if (change.amount !== undefined && change.unit) {
          next.push({
            name: change.with ?? change.name,
            amount: change.amount,
            unit: change.unit,
          });
        }
        break;
      default:
        break;
    }
  }

  return next;
}

export function parseKcalGoal(goal: string): number | undefined {
  const match = goal.match(/(\d+(?:[.,]\d+)?)\s*kcal/i);
  if (!match?.[1]) {
    return undefined;
  }
  const value = Number(match[1].replace(',', '.'));
  return Number.isFinite(value) ? value : undefined;
}

export function isKcalGoalMet(
  goalMaxKcal: number | undefined,
  actualKcal: number | undefined,
): boolean | undefined {
  if (goalMaxKcal === undefined || actualKcal === undefined) {
    return undefined;
  }
  return actualKcal <= goalMaxKcal;
}
