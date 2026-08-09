/** Normalizacja i walidacja EAN‑8 / EAN‑13 (cyfry, opcjonalnie wiodące zera). */

export function normalizeBarcode(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function isValidEan(barcode: string): boolean {
  const digits = normalizeBarcode(barcode);
  if (digits.length !== 8 && digits.length !== 13) {
    return false;
  }
  return verifyEanChecksum(digits);
}

function verifyEanChecksum(digits: string): boolean {
  let sum = 0;
  for (let index = 0; index < digits.length - 1; index += 1) {
    const value = Number(digits[index]);
    const fromRight = digits.length - 1 - index;
    sum += fromRight % 2 === 0 ? value : value * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(digits[digits.length - 1]);
}
