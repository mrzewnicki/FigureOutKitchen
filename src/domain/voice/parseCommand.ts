import * as searchText from '../search/normalize';
import type {Unit} from '../types';
import {
  ADD_TO_SHOPPING_SUFFIXES,
  ADD_VERBS,
  CHECK_STOCK_PREFIXES,
  FIND_RECIPE_PHRASES,
  FIND_SUBSTITUTE_PREFIXES,
  MARK_PURCHASED_PREFIXES,
  NAVIGATE_PREFIXES,
  NEXT_STEP_PHRASES,
  PREVIOUS_STEP_PHRASES,
  READ_DESCRIPTION_PHRASES,
  READ_STEP_PHRASES,
  REMOVE_FROM_SHOPPING_SUFFIXES,
  REMOVE_VERBS,
  REPEAT_STEP_PHRASES,
  START_TIMER_PHRASES,
  STOP_PHRASES,
  matchLongestPrefix,
  matchLongestSuffix,
  matchesExactPhrase,
} from './grammar';
import {resolveNavigationTarget} from './navigationMap';
import {parseNumberPhrase} from './numberWords';
import type {ParsedVoiceCommand, VoiceEntities, VoiceIntent} from './types';
import {resolveUnit} from './unitsMap';

const HIGH_CONFIDENCE = 0.95;
const MEDIUM_CONFIDENCE = 0.8;

function command(
  intent: VoiceIntent,
  entities: VoiceEntities = {},
  missingFields: string[] = [],
  confidence = HIGH_CONFIDENCE,
): ParsedVoiceCommand {
  return {intent, entities, confidence, missingFields};
}

function unknown(): ParsedVoiceCommand {
  return command('UNKNOWN', {}, [], 0);
}

interface QuantityUnitExtract {
  quantity?: number;
  unit?: Unit;
  productTokens: string[];
}

/**
 * Wyciąga liczbę i jednostkę z tokenów; reszta to nazwa produktu.
 */
function extractQuantityUnitAndProduct(
  tokens: readonly string[],
): QuantityUnitExtract {
  if (tokens.length === 0) {
    return {productTokens: []};
  }

  for (let index = 0; index < tokens.length; index += 1) {
    const numberParsed = parseNumberPhrase(tokens.slice(index));
    if (!numberParsed) {
      continue;
    }

    const afterNumber = index + numberParsed.consumed;
    const unitToken = tokens[afterNumber];
    const unit = unitToken !== undefined ? resolveUnit(unitToken) : undefined;

    if (unit !== undefined) {
      return {
        quantity: numberParsed.value,
        unit,
        productTokens: [
          ...tokens.slice(0, index),
          ...tokens.slice(afterNumber + 1),
        ],
      };
    }

    return {
      quantity: numberParsed.value,
      productTokens: [
        ...tokens.slice(0, index),
        ...tokens.slice(afterNumber),
      ],
    };
  }

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === undefined) {
      continue;
    }
    const unit = resolveUnit(token);
    if (unit !== undefined) {
      return {
        unit,
        productTokens: [
          ...tokens.slice(0, index),
          ...tokens.slice(index + 1),
        ],
      };
    }
  }

  return {productTokens: [...tokens]};
}

function missingQuantityUnit(
  quantity: number | undefined,
  unit: Unit | undefined,
): string[] {
  const missing: string[] = [];
  if (quantity === undefined) {
    missing.push('quantity');
  }
  if (unit === undefined) {
    missing.push('unit');
  }
  return missing;
}

function productEntity(productTokens: readonly string[]): VoiceEntities {
  const product = productTokens.join(' ').trim();
  return product.length > 0 ? {product} : {};
}

/**
 * Deterministyczny parser komend głosowych.
 * AI jest używane dopiero gdy wynik to `UNKNOWN`.
 */
export function parseCommand(rawText: string): ParsedVoiceCommand {
  const normalized = searchText.normalize(rawText);
  if (normalized.length === 0) {
    return unknown();
  }

  const tokens = normalized.split(' ');

  if (matchesExactPhrase(tokens, STOP_PHRASES)) {
    return command('STOP');
  }

  if (matchesExactPhrase(tokens, NEXT_STEP_PHRASES)) {
    return command('NEXT_STEP');
  }

  if (matchesExactPhrase(tokens, PREVIOUS_STEP_PHRASES)) {
    return command('PREVIOUS_STEP');
  }

  if (matchesExactPhrase(tokens, REPEAT_STEP_PHRASES)) {
    return command('REPEAT_STEP');
  }

  if (matchesExactPhrase(tokens, READ_DESCRIPTION_PHRASES)) {
    return command('READ_DESCRIPTION');
  }

  const readStepPrefix = matchLongestPrefix(tokens, READ_STEP_PHRASES);
  if (readStepPrefix) {
    const rest = tokens.slice(readStepPrefix.length);
    const stepNumber = parseNumberPhrase(rest);
    const entities: VoiceEntities = {};
    if (stepNumber) {
      entities.stepNumber = stepNumber.value;
    }
    return command('READ_STEP', entities);
  }

  const timerPrefix = matchLongestPrefix(tokens, START_TIMER_PHRASES);
  if (timerPrefix) {
    const rest = tokens.slice(timerPrefix.length);
    const duration = parseNumberPhrase(rest);
    const entities: VoiceEntities = {};
    if (duration) {
      entities.quantity = duration.value;
    }
    return command('START_TIMER', entities);
  }

  if (matchesExactPhrase(tokens, FIND_RECIPE_PHRASES)) {
    return command('FIND_RECIPE');
  }

  const findRecipePrefix = matchLongestPrefix(tokens, FIND_RECIPE_PHRASES);
  if (findRecipePrefix && tokens.length > findRecipePrefix.length) {
    const recipe = tokens.slice(findRecipePrefix.length).join(' ').trim();
    return command('FIND_RECIPE', recipe.length > 0 ? {recipe} : {});
  }

  const substitutePrefix = matchLongestPrefix(tokens, FIND_SUBSTITUTE_PREFIXES);
  if (substitutePrefix) {
    const productTokens = tokens.slice(substitutePrefix.length);
    const entities = productEntity(productTokens);
    const missingFields =
      entities.product === undefined ? ['product'] : [];
    return command(
      'FIND_SUBSTITUTE',
      entities,
      missingFields,
      missingFields.length > 0 ? MEDIUM_CONFIDENCE : HIGH_CONFIDENCE,
    );
  }

  const shoppingAddSuffix = matchLongestSuffix(
    tokens,
    ADD_TO_SHOPPING_SUFFIXES,
  );
  if (
    shoppingAddSuffix &&
    tokens[0] !== undefined &&
    (ADD_VERBS as readonly string[]).includes(tokens[0])
  ) {
    const middle = tokens.slice(1, tokens.length - shoppingAddSuffix.length);
    const extracted = extractQuantityUnitAndProduct(middle);
    const entities: VoiceEntities = {
      ...productEntity(extracted.productTokens),
      ...(extracted.quantity !== undefined
        ? {quantity: extracted.quantity}
        : {}),
      ...(extracted.unit !== undefined ? {unit: extracted.unit} : {}),
    };
    const missingFields =
      entities.product === undefined ? ['product'] : [];
    return command('ADD_TO_SHOPPING', entities, missingFields);
  }

  const shoppingRemoveSuffix = matchLongestSuffix(
    tokens,
    REMOVE_FROM_SHOPPING_SUFFIXES,
  );
  if (
    shoppingRemoveSuffix &&
    tokens[0] !== undefined &&
    (REMOVE_VERBS as readonly string[]).includes(tokens[0])
  ) {
    const middle = tokens.slice(
      1,
      tokens.length - shoppingRemoveSuffix.length,
    );
    const extracted = extractQuantityUnitAndProduct(middle);
    const entities: VoiceEntities = {
      ...productEntity(extracted.productTokens),
      ...(extracted.quantity !== undefined
        ? {quantity: extracted.quantity}
        : {}),
      ...(extracted.unit !== undefined ? {unit: extracted.unit} : {}),
    };
    const missingFields =
      entities.product === undefined ? ['product'] : [];
    return command('REMOVE_FROM_SHOPPING', entities, missingFields);
  }

  const checkPrefix = matchLongestPrefix(tokens, CHECK_STOCK_PREFIXES);
  if (checkPrefix) {
    const productTokens = tokens.slice(checkPrefix.length);
    const entities = productEntity(productTokens);
    const missingFields =
      entities.product === undefined ? ['product'] : [];
    return command('CHECK_STOCK', entities, missingFields);
  }

  const purchasedPrefix = matchLongestPrefix(tokens, MARK_PURCHASED_PREFIXES);
  if (purchasedPrefix) {
    const productTokens = tokens.slice(purchasedPrefix.length);
    const entities = productEntity(productTokens);
    const missingFields =
      entities.product === undefined ? ['product'] : [];
    return command('MARK_PURCHASED', entities, missingFields);
  }

  const navigatePrefix = matchLongestPrefix(tokens, NAVIGATE_PREFIXES);
  if (navigatePrefix) {
    const screenText = tokens.slice(navigatePrefix.length).join(' ');
    const screen = resolveNavigationTarget(screenText);
    if (screen !== undefined) {
      return command('NAVIGATE', {screen});
    }
    return command('NAVIGATE', {}, ['screen'], MEDIUM_CONFIDENCE);
  }

  const bareScreen = resolveNavigationTarget(normalized);
  if (bareScreen !== undefined && tokens.length <= 3) {
    return command('NAVIGATE', {screen: bareScreen});
  }

  if (
    tokens[0] !== undefined &&
    (ADD_VERBS as readonly string[]).includes(tokens[0])
  ) {
    const rest = tokens.slice(1);
    if (rest.length === 0) {
      return unknown();
    }
    const extracted = extractQuantityUnitAndProduct(rest);
    const entities: VoiceEntities = {
      ...productEntity(extracted.productTokens),
      ...(extracted.quantity !== undefined
        ? {quantity: extracted.quantity}
        : {}),
      ...(extracted.unit !== undefined ? {unit: extracted.unit} : {}),
    };
    const missingFields = [
      ...(entities.product === undefined ? ['product'] : []),
      ...missingQuantityUnit(extracted.quantity, extracted.unit),
    ];
    return command(
      'ADD_PRODUCT',
      entities,
      missingFields,
      missingFields.length > 0 ? MEDIUM_CONFIDENCE : HIGH_CONFIDENCE,
    );
  }

  if (
    tokens[0] !== undefined &&
    (REMOVE_VERBS as readonly string[]).includes(tokens[0])
  ) {
    const rest = tokens.slice(1);
    if (rest.length === 0) {
      return unknown();
    }
    const extracted = extractQuantityUnitAndProduct(rest);
    const entities: VoiceEntities = {
      ...productEntity(extracted.productTokens),
      ...(extracted.quantity !== undefined
        ? {quantity: extracted.quantity}
        : {}),
      ...(extracted.unit !== undefined ? {unit: extracted.unit} : {}),
    };
    const missingFields =
      entities.product === undefined ? ['product'] : [];
    return command('REMOVE_PRODUCT', entities, missingFields);
  }

  return unknown();
}
