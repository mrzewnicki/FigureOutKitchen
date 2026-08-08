import {useMemo} from 'react';

import {toIsoDate} from '@/domain/date/isoDate';
import {expiryInfo, ExpiryInfo, mostUrgentStatus} from '@/domain/inventory/expiry';
import {
  ProductStock,
  ProductStockContext,
  stockByProduct,
} from '@/domain/inventory/stock';
import {BaseUnit, Id, Product, Unit} from '@/domain/types';
import {UNIT_KIND, BASE_UNIT_BY_KIND} from '@/domain/units/constants';

import {useInventoryStore} from '../store/useInventoryStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';

export interface PantryEntry {
  product: Product;
  stock: ProductStock;
  expiry: ExpiryInfo;
  /** Najpilniejszy status wśród partii — decyduje o oznaczeniu na liście. */
  urgency: ExpiryInfo['status'];
}

/** Jednostka agregacji stanu wynika z jednostki domyślnej produktu. */
export function baseUnitOf(unit: Unit): BaseUnit | undefined {
  const kind = UNIT_KIND[unit];
  return kind === 'package' ? undefined : BASE_UNIT_BY_KIND[kind];
}

export function usePantryStock(): {
  entries: PantryEntry[];
  isLoading: boolean;
  hasError: boolean;
  today: string;
} {
  const products = useProductsStore(state => state.products);
  const productsStatus = useProductsStore(state => state.status);
  const productsError = useProductsStore(state => state.hasError);
  const items = useInventoryStore(state => state.items);
  const inventoryStatus = useInventoryStore(state => state.status);
  const inventoryError = useInventoryStore(state => state.hasError);

  const today = useMemo(() => toIsoDate(new Date()), []);

  const entries = useMemo(() => {
    const productsById = new Map<Id, Product>(
      products.map(product => [product.id, product]),
    );

    const contextOf = (productId: Id): ProductStockContext | undefined => {
      const product = productsById.get(productId);
      if (!product) {
        return undefined;
      }
      return {
        measurement: product.measurement,
        baseUnit: baseUnitOf(product.defaultUnit),
      };
    };

    const stock = stockByProduct(items, contextOf);
    const result: PantryEntry[] = [];

    for (const [productId, productStock] of stock) {
      const product = productsById.get(productId);
      if (!product) {
        // Partia bez produktu w katalogu — dane niespójne, pomijamy zamiast
        // pokazywać pozycję bez nazwy.
        continue;
      }

      const statuses = productStock.batches.map(
        batch => expiryInfo(batch.expiryDate, today).status,
      );

      result.push({
        product,
        stock: productStock,
        expiry: expiryInfo(productStock.nearestExpiry, today),
        urgency: mostUrgentStatus(statuses),
      });
    }

    return result.sort((left, right) =>
      left.product.name.localeCompare(right.product.name, 'pl'),
    );
  }, [items, products, today]);

  return {
    entries,
    isLoading: productsStatus === 'loading' || inventoryStatus === 'loading',
    hasError: productsError || inventoryError,
    today,
  };
}
