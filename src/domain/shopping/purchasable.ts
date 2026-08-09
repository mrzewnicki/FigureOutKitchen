import {err, ok, Result} from '../result';
import {CanonicalQuantity, ProductMeasurement, Quantity} from '../types';
import {QUANTITY_EPSILON} from '../units/constants';
import {ConversionErrorCode, convert, toCanonical} from '../units/convert';
import {MASS_ROUNDING_STEP, VOLUME_ROUNDING_STEP} from './constants';

/**
 * Zaokrąglanie do jednostki zakupowej wg docs/04-domain-algorithms.md §9.
 * Zasada nadrzędna: **nigdy w dół** — lepiej kupić więcej niż zabraknąć.
 */

export interface PurchasableQuantity {
  /** Ilość do kupienia w jednostce, którą widzi użytkownik. */
  quantity: Quantity;
  /** Ta sama ilość w jednostce bazowej — do sumowania i porównań. */
  canonical: CanonicalQuantity;
}

export function roundUpToPurchasable(
  shortage: CanonicalQuantity,
  measurement?: ProductMeasurement,
): Result<PurchasableQuantity, ConversionErrorCode> {
  if (shortage.amount <= 0) {
    return ok({
      quantity: {amount: 0, unit: shortage.unit},
      canonical: {amount: 0, unit: shortage.unit},
    });
  }

  const pkg = measurement?.package;
  if (pkg) {
    const perPackage = toCanonical({amount: 1, unit: pkg.unit}, measurement);
    if (!perPackage.ok) {
      return perPackage;
    }

    const packageCanonicalAmount = perPackage.value.amount * pkg.amount;
    if (packageCanonicalAmount <= 0) {
      return err('invalid_package_definition');
    }

    const shortageInPackageUnit =
      shortage.unit === perPackage.value.unit
        ? ok(shortage)
        : convert(shortage, perPackage.value.unit, measurement);
    if (!shortageInPackageUnit.ok) {
      return shortageInPackageUnit;
    }

    const packages = ceilWithTolerance(
      shortageInPackageUnit.value.amount / packageCanonicalAmount,
    );

    return ok({
      quantity: {amount: packages, unit: 'package'},
      canonical: {
        amount: packages * packageCanonicalAmount,
        unit: perPackage.value.unit,
      },
    });
  }

  if (shortage.unit === 'piece') {
    const pieces = ceilWithTolerance(shortage.amount);
    return ok({
      quantity: {amount: pieces, unit: 'piece'},
      canonical: {amount: pieces, unit: 'piece'},
    });
  }

  const step = shortage.unit === 'g' ? MASS_ROUNDING_STEP : VOLUME_ROUNDING_STEP;
  const rounded = ceilWithTolerance(shortage.amount / step) * step;

  return ok({
    quantity: {amount: rounded, unit: shortage.unit},
    canonical: {amount: rounded, unit: shortage.unit},
  });
}

/**
 * `Math.ceil` na wyniku dzielenia liczb zmiennoprzecinkowych potrafi dorzucić
 * całe opakowanie przy różnicy rzędu 1e-12. Tolerancja pilnuje, żeby „dokładnie
 * dwa opakowania" nie stały się trzema.
 */
function ceilWithTolerance(value: number): number {
  const ceiling = Math.ceil(value);
  return ceiling - value > 1 - QUANTITY_EPSILON ? ceiling - 1 : ceiling;
}
