import {ok, Result} from '../result';
import {
  BaseUnit,
  Id,
  InventoryItem,
  InventoryTransactionDraft,
  ProductMeasurement,
  Quantity,
  TransactionReason,
  TransactionType,
} from '../types';
import {ConversionErrorCode, convert, toCanonical} from '../units/convert';
import {QUANTITY_EPSILON} from '../units/constants';
import {sortFefo} from './stock';

/**
 * Zdejmowanie ze stanu wg docs/04-domain-algorithms.md §5.
 *
 * Funkcja niczego nie zapisuje — zwraca plan, który warstwa danych wykonuje
 * w jednej transakcji Firestore. Dzięki temu algorytm FEFO da się przetestować
 * bez bazy, a zapis jest atomowy.
 */

export interface ConsumptionRequest {
  productId: Id;
  quantity: Quantity;
  batches: readonly InventoryItem[];
  measurement?: ProductMeasurement;
}

export interface ConsumptionEntry {
  inventoryItemId: Id;
  /** Ilość zdjęta z tej partii, dodatnia, w jednostce bazowej planu. */
  takenCanonical: number;
  remainingCanonical: number;
  isDepleted: boolean;
}

export interface ConsumptionPlan {
  productId: Id;
  baseUnit: BaseUnit;
  requestedCanonical: number;
  entries: ConsumptionEntry[];
  /** Ile zabrakło. Spiżarnia nie schodzi poniżej zera — brak tylko raportujemy. */
  shortfallCanonical: number;
  /** Partie pominięte, bo brakuje danych do przeliczenia jednostek. */
  unconvertibleBatchIds: Id[];
}

export function planConsumption(
  request: ConsumptionRequest,
): Result<ConsumptionPlan, ConversionErrorCode> {
  const need = toCanonical(request.quantity, request.measurement);
  if (!need.ok) {
    return need;
  }

  const baseUnit = need.value.unit;
  let remaining = need.value.amount;

  const entries: ConsumptionEntry[] = [];
  const unconvertibleBatchIds: Id[] = [];

  for (const batch of sortFefo(request.batches)) {
    if (remaining <= QUANTITY_EPSILON) {
      break;
    }

    const available = availableInBaseUnit(batch, baseUnit, request.measurement);
    if (available === undefined) {
      unconvertibleBatchIds.push(batch.id);
      continue;
    }
    if (available <= 0) {
      continue;
    }

    const taken = Math.min(remaining, available);
    const left = available - taken;

    entries.push({
      inventoryItemId: batch.id,
      takenCanonical: taken,
      remainingCanonical: left <= QUANTITY_EPSILON ? 0 : left,
      isDepleted: left <= QUANTITY_EPSILON,
    });

    remaining -= taken;
  }

  return ok({
    productId: request.productId,
    baseUnit,
    requestedCanonical: need.value.amount,
    entries,
    shortfallCanonical: remaining <= QUANTITY_EPSILON ? 0 : remaining,
    unconvertibleBatchIds,
  });
}

function availableInBaseUnit(
  batch: InventoryItem,
  baseUnit: BaseUnit,
  measurement?: ProductMeasurement,
): number | undefined {
  if (batch.canonical.unit === baseUnit) {
    return batch.canonical.amount;
  }
  const converted = convert(batch.canonical, baseUnit, measurement);
  return converted.ok ? converted.value.amount : undefined;
}

/**
 * Zamienia plan na wpisy historii. Saldo jest ujemne dla zużycia i wyrzucenia —
 * transakcje są append-only i muszą się sumować do bieżącego stanu.
 */
export function buildConsumptionTransactions(
  plan: ConsumptionPlan,
  options: {
    type: Extract<TransactionType, 'CONSUME' | 'DISCARD'>;
    occurredAt: Date;
    reason?: TransactionReason;
  },
): InventoryTransactionDraft[] {
  return plan.entries.map(entry => ({
    productId: plan.productId,
    inventoryItemId: entry.inventoryItemId,
    type: options.type,
    quantity: {amount: entry.takenCanonical, unit: plan.baseUnit},
    canonical: {amount: -entry.takenCanonical, unit: plan.baseUnit},
    reason: options.reason,
    occurredAt: options.occurredAt,
  }));
}

/** Wpis historii dla dodania partii. Saldo dodatnie. */
export function buildAdditionTransaction(options: {
  productId: Id;
  inventoryItemId?: Id;
  type: Extract<TransactionType, 'ADD' | 'PURCHASE' | 'ADJUST'>;
  quantity: Quantity;
  canonical: {amount: number; unit: BaseUnit};
  occurredAt: Date;
  reason?: TransactionReason;
}): InventoryTransactionDraft {
  return {
    productId: options.productId,
    inventoryItemId: options.inventoryItemId,
    type: options.type,
    quantity: options.quantity,
    canonical: options.canonical,
    reason: options.reason,
    occurredAt: options.occurredAt,
  };
}

export function hasShortfall(plan: ConsumptionPlan): boolean {
  return plan.shortfallCanonical > QUANTITY_EPSILON;
}
