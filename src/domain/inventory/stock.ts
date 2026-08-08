import {compareIsoDate} from '../date/isoDate';
import {
  BaseUnit,
  CanonicalQuantity,
  Id,
  InventoryItem,
  IsoDate,
  ProductMeasurement,
  Quantity,
} from '../types';
import {convert, fromCanonical} from '../units/convert';
import {BASE_UNIT_PRIORITY} from './constants';

/**
 * Stan produktu nie jest osobnym dokumentem — to suma partii, liczona tutaj
 * (docs/03-data-model.md, docs/04-domain-algorithms.md §5).
 */
export interface ProductStock {
  productId: Id;
  canonical: CanonicalQuantity;
  /** Partie w kolejności FEFO — pierwsza do zużycia jest pierwsza. */
  batches: InventoryItem[];
  nearestExpiry?: IsoDate;
  /**
   * Partie pominięte w sumie, bo brakuje danych do przeliczenia na wspólną
   * jednostkę. UI musi to pokazać, zamiast milcząco zaniżać stan.
   */
  unconvertibleBatchIds: Id[];
}

export interface ProductStockContext {
  measurement?: ProductMeasurement;
  /** Jednostka agregacji wynikająca z `defaultUnit` produktu. */
  baseUnit?: BaseUnit;
}

/**
 * Kolejność zużycia FEFO: najpierw najbliższy termin ważności, a gdy terminu
 * brak — najstarsza partia. Partie bez terminu idą po tych z terminem, bo
 * o produkcie bez daty wiemy mniej i nie chcemy go zużywać przed tym, który
 * na pewno się psuje.
 */
export function sortFefo(items: readonly InventoryItem[]): InventoryItem[] {
  return [...items].sort((left, right) => {
    if (left.expiryDate && right.expiryDate) {
      const byExpiry = compareIsoDate(left.expiryDate, right.expiryDate);
      if (byExpiry !== 0) {
        return byExpiry;
      }
    } else if (left.expiryDate) {
      return -1;
    } else if (right.expiryDate) {
      return 1;
    }

    return left.addedAt.getTime() - right.addedAt.getTime();
  });
}

export function stockByProduct(
  items: readonly InventoryItem[],
  contextOf: (productId: Id) => ProductStockContext | undefined,
): Map<Id, ProductStock> {
  const grouped = new Map<Id, InventoryItem[]>();
  for (const item of items) {
    const bucket = grouped.get(item.productId);
    if (bucket) {
      bucket.push(item);
    } else {
      grouped.set(item.productId, [item]);
    }
  }

  const result = new Map<Id, ProductStock>();

  for (const [productId, batches] of grouped) {
    const context = contextOf(productId);
    const sorted = sortFefo(batches);
    const targetUnit = context?.baseUnit ?? dominantBaseUnit(sorted);

    let total = 0;
    const unconvertibleBatchIds: Id[] = [];

    for (const batch of sorted) {
      if (batch.canonical.unit === targetUnit) {
        total += batch.canonical.amount;
        continue;
      }

      const converted = convert(batch.canonical, targetUnit, context?.measurement);
      if (converted.ok) {
        total += converted.value.amount;
      } else {
        unconvertibleBatchIds.push(batch.id);
      }
    }

    const expiryDates = sorted
      .map(batch => batch.expiryDate)
      .filter((value): value is IsoDate => value !== undefined);

    result.set(productId, {
      productId,
      canonical: {amount: total, unit: targetUnit},
      batches: sorted,
      nearestExpiry: expiryDates[0],
      unconvertibleBatchIds,
    });
  }

  return result;
}

/**
 * Ilość pozostała w partii, wyrażona w jednostce, w której użytkownik ją wpisał.
 * Kupił „2 kg" i po zużyciu 300 g chce widzieć „1,7 kg", nie „1700 g". Gdy
 * przeliczenie jest niemożliwe, pokazujemy jednostkę bazową — lepiej mniej
 * wygodnie niż nieprawdziwie.
 */
export function expressRemaining(
  original: Quantity,
  remaining: CanonicalQuantity,
  measurement?: ProductMeasurement,
): Quantity {
  const converted = fromCanonical(remaining, original.unit, measurement);
  return converted.ok ? converted.value : {...remaining};
}

/**
 * Gdy produkt nie narzuca jednostki, wybieramy tę występującą w największej
 * liczbie partii. Remis rozstrzyga stała kolejność, żeby wynik nie zależał od
 * kolejności odczytu dokumentów z bazy.
 */
function dominantBaseUnit(batches: readonly InventoryItem[]): BaseUnit {
  const counts = new Map<BaseUnit, number>();
  for (const batch of batches) {
    counts.set(batch.canonical.unit, (counts.get(batch.canonical.unit) ?? 0) + 1);
  }

  let best: BaseUnit = 'g';
  let bestCount = -1;

  for (const unit of BASE_UNIT_PRIORITY) {
    const count = counts.get(unit) ?? 0;
    if (count > bestCount) {
      best = unit;
      bestCount = count;
    }
  }

  return best;
}
