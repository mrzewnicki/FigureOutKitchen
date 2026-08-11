import {isValidEan, normalizeBarcode} from './barcode';

/**
 * Filtruje kody z OCR: tylko poprawne EAN-8/13 (checksum). Kolejność zachowana,
 * duplikaty usuwane.
 */
export function extractValidBarcodes(
  raw: readonly string[] | undefined,
): string[] {
  if (!raw || raw.length === 0) {
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const code = normalizeBarcode(item);
    if (!isValidEan(code) || seen.has(code)) {
      continue;
    }
    seen.add(code);
    out.push(code);
  }
  return out;
}
