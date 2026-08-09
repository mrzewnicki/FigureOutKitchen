import {err, ok, Result} from '@/domain/result';
import {normalize} from '@/domain/search/normalize';
import {Product, ProductDraft, SCHEMA_VERSION} from '@/domain/types';

import {productSchema} from './schemas';
import {compact, isRecord, toDate} from './values';

export type DecodeError = string;

/**
 * Dokument niezgodny ze schematem pomijamy zamiast wywracać cały ekran —
 * lista produktów musi się pokazać nawet gdy jeden wpis jest uszkodzony.
 * Wywołujący zgłasza takie przypadki do logu.
 */
export function decodeProduct(
  id: string,
  raw: unknown,
): Result<Product, DecodeError> {
  if (!isRecord(raw)) {
    return err(`Produkt ${id}: dokument nie jest obiektem.`);
  }

  const source = isRecord(raw.source)
    ? {...raw.source, fetchedAt: toDate(raw.source.fetchedAt)}
    : raw.source;

  const parsed = productSchema.safeParse({
    ...raw,
    id,
    source,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  });

  if (!parsed.success) {
    return err(`Produkt ${id}: ${parsed.error.issues[0]?.message ?? 'nieznany błąd'}`);
  }

  return ok(parsed.data);
}

/**
 * `nameNormalized` jest wyliczane tutaj, żeby nie mogło się rozjechać
 * z `name` — indeks wyszukiwania opiera się właśnie na nim.
 */
export function encodeProductDraft(
  draft: ProductDraft,
  timestamps: {createdAt?: Date; updatedAt: Date},
): Record<string, unknown> {
  return compact({
    name: draft.name.trim(),
    nameNormalized: normalize(draft.name),
    aliases: draft.aliases.map(alias => alias.trim()).filter(Boolean),
    brand: draft.brand?.trim() || undefined,
    category: draft.category,
    defaultUnit: draft.defaultUnit,
    measurement: draft.measurement,
    nutrition: draft.nutrition,
    nutritionBasis: draft.nutritionBasis,
    barcodes: draft.barcodes,
    source: draft.source,
    tags: draft.tags,
    allergens: draft.allergens?.map(item => item.trim()).filter(Boolean) ?? [],
    ingredientsText: draft.ingredientsText?.trim() || undefined,
    notes: draft.notes?.trim() || undefined,
    isArchived: draft.isArchived,
    ...(timestamps.createdAt ? {createdAt: timestamps.createdAt} : {}),
    updatedAt: timestamps.updatedAt,
    schemaVersion: SCHEMA_VERSION,
  });
}
