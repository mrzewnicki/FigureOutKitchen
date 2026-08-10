import {Id} from './common';

export type AiUseCase =
  | 'substitute'
  | 'voice_intent'
  | 'recipe_suggestion'
  | 'recipe_modification'
  | 'ingredient_label_ocr';

export interface AiRequestLog {
  id: Id;
  useCase: AiUseCase;
  model: string;
  promptSummary: string;
  responseSummary: string;
  accepted?: boolean;
  tokens?: {input: number; output: number};
  createdAt: Date;
  schemaVersion: number;
}

export type AiRequestLogDraft = Omit<AiRequestLog, 'id' | 'schemaVersion'>;

/** Dzienny limit zapytań AI per użytkownik (docs/06-features/09-ai.md). */
export const AI_DAILY_REQUEST_LIMIT = 40;
