import type {Unit} from '../types';

export type VoiceIntent =
  | 'ADD_PRODUCT'
  | 'REMOVE_PRODUCT'
  | 'CHECK_STOCK'
  | 'FIND_RECIPE'
  | 'FIND_SUBSTITUTE'
  | 'ADD_TO_SHOPPING'
  | 'REMOVE_FROM_SHOPPING'
  | 'MARK_PURCHASED'
  | 'NAVIGATE'
  | 'NEXT_STEP'
  | 'PREVIOUS_STEP'
  | 'REPEAT_STEP'
  | 'READ_STEP'
  | 'READ_DESCRIPTION'
  | 'START_TIMER'
  | 'STOP'
  | 'UNKNOWN';

/** Nazwa trasy nawigacji (angielska), zgodna z `Routes` w app/navigation. */
export type VoiceScreenId = string;

export interface VoiceEntities {
  product?: string;
  quantity?: number;
  unit?: Unit;
  recipe?: string;
  screen?: VoiceScreenId;
  stepNumber?: number;
}

export interface ParsedVoiceCommand {
  intent: VoiceIntent;
  entities: VoiceEntities;
  confidence: number;
  missingFields: string[];
}
