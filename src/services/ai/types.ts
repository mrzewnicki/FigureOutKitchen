import {Result} from '@/domain/result';

export type AiErrorCode =
  | 'timeout'
  | 'network'
  | 'unauthorized'
  | 'rate_limit'
  | 'invalid_response'
  | 'daily_limit'
  | 'cancelled'
  | 'not_configured';

export interface AiError {
  code: AiErrorCode;
  message: string;
}

export type AiResult<T> = Result<T, AiError>;

export interface AiCompletionTokens {
  input: number;
  output: number;
}

export interface AiCompletionSuccess {
  /** Parsed JSON body from the model. */
  content: unknown;
  model: string;
  tokens?: AiCompletionTokens;
}
