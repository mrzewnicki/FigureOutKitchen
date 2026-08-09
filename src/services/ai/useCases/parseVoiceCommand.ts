import {ParsedVoiceCommand, VoiceIntent} from '@/domain/voice/types';

import {completeChatJson} from '../aiClient';
import {VOICE_INTENT_SYSTEM_PROMPT} from '../prompts';
import {parseVoiceIntentResponse} from '../schemas';
import {AiResult} from '../types';
import {toInvalidResponse, withDailyLimit} from '../withDailyLimit';

const ALLOWED_INTENTS = new Set<VoiceIntent>([
  'ADD_PRODUCT',
  'REMOVE_PRODUCT',
  'CHECK_STOCK',
  'FIND_RECIPE',
  'FIND_SUBSTITUTE',
  'ADD_TO_SHOPPING',
  'REMOVE_FROM_SHOPPING',
  'MARK_PURCHASED',
  'NAVIGATE',
  'NEXT_STEP',
  'PREVIOUS_STEP',
  'REPEAT_STEP',
  'READ_STEP',
  'READ_DESCRIPTION',
  'START_TIMER',
  'STOP',
  'UNKNOWN',
]);

export interface ParseVoiceCommandInput {
  transcript: string;
  availableIntents?: VoiceIntent[];
  currentScreen?: string;
}

/**
 * AI #2 — tylko gdy parser deterministyczny nie rozpoznał komendy.
 */
export async function parseVoiceCommandWithAi(
  input: ParseVoiceCommandInput,
  options?: {signal?: AbortSignal},
): Promise<AiResult<ParsedVoiceCommand>> {
  return withDailyLimit(
    {
      useCase: 'voice_intent',
      promptSummary: `voice:${input.transcript.slice(0, 80)}`,
    },
    async () => {
      const completion = await completeChatJson({
        systemPrompt: VOICE_INTENT_SYSTEM_PROMPT,
        userContent: JSON.stringify({
          transcript: input.transcript,
          availableIntents: input.availableIntents ?? [...ALLOWED_INTENTS],
          currentScreen: input.currentScreen,
        }),
        temperature: 0.1,
        signal: options?.signal,
      });

      if (!completion.ok) {
        return {
          ok: false,
          error: completion.error,
          responseSummary: completion.error.code,
        };
      }

      const parsed = parseVoiceIntentResponse(completion.value.content);
      if (!parsed.ok) {
        return {
          ok: false,
          error: toInvalidResponse(parsed.error),
          model: completion.value.model,
          responseSummary: 'invalid_response',
          tokens: completion.value.tokens,
        };
      }

      if (!ALLOWED_INTENTS.has(parsed.value.intent as VoiceIntent)) {
        return {
          ok: false,
          error: toInvalidResponse('intent outside allow-list'),
          model: completion.value.model,
          responseSummary: 'invalid_intent',
          tokens: completion.value.tokens,
        };
      }

      const entities = parsed.value.entities as ParsedVoiceCommand['entities'];
      const value: ParsedVoiceCommand = {
        intent: parsed.value.intent as VoiceIntent,
        entities: {
          product:
            typeof entities.product === 'string' ? entities.product : undefined,
          quantity:
            typeof entities.quantity === 'number'
              ? entities.quantity
              : undefined,
          unit:
            typeof entities.unit === 'string'
              ? (entities.unit as ParsedVoiceCommand['entities']['unit'])
              : undefined,
          recipe:
            typeof entities.recipe === 'string' ? entities.recipe : undefined,
          screen:
            typeof entities.screen === 'string' ? entities.screen : undefined,
          stepNumber:
            typeof entities.stepNumber === 'number'
              ? entities.stepNumber
              : undefined,
        },
        confidence: parsed.value.confidence,
        missingFields: parsed.value.missingFields,
      };

      return {
        ok: true,
        value,
        model: completion.value.model,
        responseSummary: value.intent,
        tokens: completion.value.tokens,
      };
    },
  );
}
