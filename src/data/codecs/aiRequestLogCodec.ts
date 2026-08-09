import {err, ok, Result} from '@/domain/result';
import {AiRequestLog, AiRequestLogDraft, SCHEMA_VERSION} from '@/domain/types';

import {DecodeError} from './productCodec';
import {aiRequestLogSchema} from './schemas';
import {compact, isRecord, toDate} from './values';

export function decodeAiRequestLog(
  id: string,
  raw: unknown,
): Result<AiRequestLog, DecodeError> {
  if (!isRecord(raw)) {
    return err(`AiRequestLog ${id}: dokument nie jest obiektem.`);
  }

  const parsed = aiRequestLogSchema.safeParse({
    ...raw,
    id,
    createdAt: toDate(raw.createdAt),
  });

  if (!parsed.success) {
    return err(
      `AiRequestLog ${id}: ${parsed.error.issues[0]?.message ?? 'nieznany błąd'}`,
    );
  }

  return ok(parsed.data);
}

export function encodeAiRequestLogDraft(
  draft: AiRequestLogDraft,
): Record<string, unknown> {
  return compact({
    useCase: draft.useCase,
    model: draft.model,
    promptSummary: draft.promptSummary,
    responseSummary: draft.responseSummary,
    accepted: draft.accepted,
    tokens: draft.tokens,
    createdAt: draft.createdAt,
    schemaVersion: SCHEMA_VERSION,
  });
}
