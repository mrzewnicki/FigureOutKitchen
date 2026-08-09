import {formatDecimalInput, parseDecimal} from '@/domain/text/parseNumber';
import {
  Id,
  NoteKind,
  Recipe,
  RecipeDraft,
  RecipeIngredient,
  RecipeKind,
  RecipeNote,
  RecipeStep,
  Unit,
} from '@/domain/types';
import {createLocalId} from '@/features/shared/id';

/**
 * Stan kreatora. Liczby trzymamy jako tekst, żeby nie gubić przecinka w trakcie
 * pisania, a szkic dawał się serializować do pamięci urządzenia bez konwersji.
 */

export interface IngredientFormValue {
  id: Id;
  productId?: Id;
  freeText: string;
  amount: string;
  unit: Unit;
  optional: boolean;
  note: string;
}

export interface NoteFormValue {
  id: Id;
  kind: NoteKind;
  text: string;
}

export interface StepFormValue {
  id: Id;
  description: string;
  duration: string;
  equipmentIds: Id[];
  notes: NoteFormValue[];
}

export interface RecipeFormState {
  name: string;
  description: string;
  kind: RecipeKind;
  tags: string;
  servings: string;
  prepTime: string;
  baseRecipeIds: Id[];
  ingredients: IngredientFormValue[];
  steps: StepFormValue[];
  equipmentIds: Id[];
  notes: NoteFormValue[];
  isFavorite: boolean;
  isAlwaysReady: boolean;
}

export function emptyRecipeForm(): RecipeFormState {
  return {
    name: '',
    description: '',
    kind: 'complete',
    tags: '',
    servings: '2',
    prepTime: '',
    baseRecipeIds: [],
    ingredients: [],
    steps: [],
    equipmentIds: [],
    notes: [],
    isFavorite: false,
    isAlwaysReady: false,
  };
}

export function formFromRecipe(recipe: Recipe): RecipeFormState {
  return {
    name: recipe.name,
    description: recipe.description ?? '',
    kind: recipe.kind,
    tags: recipe.tags.join(', '),
    servings: String(recipe.defaultServings),
    prepTime:
      recipe.prepTimeMinutes === undefined
        ? ''
        : String(recipe.prepTimeMinutes),
    baseRecipeIds: [...recipe.baseRecipeIds],
    ingredients: recipe.ingredients.map(ingredientToForm),
    steps: recipe.steps.map(stepToForm),
    equipmentIds: [...recipe.equipmentIds],
    notes: recipe.notes.map(noteToForm),
    isFavorite: recipe.isFavorite,
    isAlwaysReady: recipe.isAlwaysReady,
  };
}

export function newIngredient(unit: Unit = 'g'): IngredientFormValue {
  return {
    id: createLocalId('ing'),
    freeText: '',
    amount: '',
    unit,
    optional: false,
    note: '',
  };
}

export function newStep(): StepFormValue {
  return {
    id: createLocalId('step'),
    description: '',
    duration: '',
    equipmentIds: [],
    notes: [],
  };
}

export function newNote(): NoteFormValue {
  return {id: createLocalId('note'), kind: 'tip', text: ''};
}

/**
 * Zamiana stanu formularza na szkic zapisu. Pola liczbowe niepoprawne stają się
 * `NaN` — walidacja domenowa (`validateRecipeDraft`) zgłosi je jako błąd,
 * zamiast po cichu podstawiać wartość zastępczą.
 */
export function draftFromForm(
  state: RecipeFormState,
  keep?: {photos?: readonly string[]},
): RecipeDraft {
  return {
    name: state.name.trim(),
    kind: state.kind,
    tags: state.tags
      .split(',')
      .map(tag => tag.trim())
      .filter(Boolean),
    description:
      state.description.trim().length > 0 ? state.description.trim() : undefined,
    photos: [...(keep?.photos ?? [])],
    baseRecipeIds: [...state.baseRecipeIds],
    ingredients: state.ingredients.map(ingredientFromForm),
    equipmentIds: [...state.equipmentIds],
    steps: state.steps.map(stepFromForm),
    notes: state.notes.map(noteFromForm),
    prepTimeMinutes: optionalNumber(state.prepTime),
    defaultServings: parseDecimal(state.servings) ?? Number.NaN,
    isFavorite: state.isFavorite,
    isAlwaysReady: state.isAlwaysReady,
  };
}

function ingredientFromForm(value: IngredientFormValue): RecipeIngredient {
  const freeText = value.freeText.trim();

  return {
    id: value.id,
    productId: value.productId,
    freeText:
      value.productId === undefined && freeText.length > 0
        ? freeText
        : undefined,
    quantity: {
      amount: parseDecimal(value.amount) ?? Number.NaN,
      unit: value.unit,
    },
    optional: value.optional,
    note: value.note.trim().length > 0 ? value.note.trim() : undefined,
  };
}

function stepFromForm(value: StepFormValue, index: number): RecipeStep {
  return {
    id: value.id,
    order: index + 1,
    description: value.description.trim(),
    notes: value.notes.map(noteFromForm),
    durationMinutes: optionalNumber(value.duration),
    equipmentIds: [...value.equipmentIds],
  };
}

function noteFromForm(value: NoteFormValue): RecipeNote {
  return {kind: value.kind, text: value.text.trim()};
}

function ingredientToForm(ingredient: RecipeIngredient): IngredientFormValue {
  return {
    id: ingredient.id,
    productId: ingredient.productId,
    freeText: ingredient.freeText ?? '',
    amount: formatDecimalInput(ingredient.quantity.amount),
    unit: ingredient.quantity.unit,
    optional: ingredient.optional,
    note: ingredient.note ?? '',
  };
}

function stepToForm(step: RecipeStep): StepFormValue {
  return {
    id: step.id,
    description: step.description,
    duration:
      step.durationMinutes === undefined ? '' : String(step.durationMinutes),
    equipmentIds: [...step.equipmentIds],
    notes: step.notes.map(note => ({
      id: createLocalId('note'),
      kind: note.kind,
      text: note.text,
    })),
  };
}

function noteToForm(note: RecipeNote): NoteFormValue {
  return {id: createLocalId('note'), kind: note.kind, text: note.text};
}

function optionalNumber(raw: string): number | undefined {
  if (raw.trim().length === 0) {
    return undefined;
  }
  return parseDecimal(raw);
}
