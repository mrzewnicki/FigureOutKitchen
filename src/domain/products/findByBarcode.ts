import {Product} from '@/domain/types';

/**
 * Szuka produktu w katalogu po kodzie kreskowym (dokładne dopasowanie w `barcodes`).
 */
export function findProductByBarcode(
  products: readonly Product[],
  barcode: string,
): Product | undefined {
  const code = barcode.trim();
  if (code.length === 0) {
    return undefined;
  }
  return products.find(product => product.barcodes.includes(code));
}
