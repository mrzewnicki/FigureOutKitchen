import {RecipeStep} from '../types';

/**
 * Kroki są numerowane ciągle od 1 (docs/06-features/03-recipes.md). Numer jest
 * pochodną pozycji na liście, więc każda operacja kończy się przenumerowaniem —
 * dziura w numeracji byłaby błędem widocznym w trybie gotowania.
 */

export function renumberSteps(steps: readonly RecipeStep[]): RecipeStep[] {
  return steps.map((step, index) => ({...step, order: index + 1}));
}

export function moveStep(
  steps: readonly RecipeStep[],
  from: number,
  to: number,
): RecipeStep[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= steps.length ||
    to >= steps.length
  ) {
    return renumberSteps(steps);
  }

  const reordered = [...steps];
  const [moved] = reordered.splice(from, 1);
  if (moved) {
    reordered.splice(to, 0, moved);
  }

  return renumberSteps(reordered);
}

export function removeStep(
  steps: readonly RecipeStep[],
  stepId: string,
): RecipeStep[] {
  return renumberSteps(steps.filter(step => step.id !== stepId));
}
