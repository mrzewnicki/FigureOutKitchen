import {err, ok, Result} from '../result';
import {
  BaseUnit,
  CanonicalQuantity,
  ProductMeasurement,
  Quantity,
  Unit,
} from '../types';
import {BASE_UNIT_BY_KIND, TO_BASE, UNIT_KIND} from './constants';

/**
 * Konwersja jednostek wg docs/04-domain-algorithms.md §1.
 *
 * Zasada nadrzędna: gdy brakuje danych, funkcja **nie zgaduje**. Zwraca błąd,
 * a warstwa wyżej decyduje — kalkulacje obniżają `coverage`, dopasowanie
 * przepisów traktuje składnik jako nieustalony, UI prosi o uzupełnienie
 * gramatury produktu.
 */

export type ConversionErrorCode =
  | 'negative_amount'
  | 'invalid_amount'
  | 'missing_package_size'
  | 'invalid_package_definition'
  | 'missing_density'
  | 'missing_piece_grams';

export type ConversionResult = Result<CanonicalQuantity, ConversionErrorCode>;

function validateAmount(amount: number): ConversionErrorCode | undefined {
  if (!Number.isFinite(amount)) {
    return 'invalid_amount';
  }
  if (amount < 0) {
    return 'negative_amount';
  }
  return undefined;
}

/**
 * Sprowadza ilość do jednostki bazowej rodzaju, w którym została podana.
 * Nie zmienia rodzaju — `250 ml` zostaje objętością, nawet jeśli produkt ma
 * gęstość. Zmianę rodzaju wykonuje `convert`.
 */
export function toCanonical(
  quantity: Quantity,
  measurement?: ProductMeasurement,
): ConversionResult {
  const invalid = validateAmount(quantity.amount);
  if (invalid) {
    return err(invalid);
  }

  const kind = UNIT_KIND[quantity.unit];

  if (kind === 'package') {
    const pkg = measurement?.package;
    if (!pkg) {
      return err('missing_package_size');
    }
    if (UNIT_KIND[pkg.unit] === 'package') {
      return err('invalid_package_definition');
    }
    const pkgInvalid = validateAmount(pkg.amount);
    if (pkgInvalid) {
      return err('invalid_package_definition');
    }
    return toCanonical(
      {amount: quantity.amount * pkg.amount, unit: pkg.unit},
      measurement,
    );
  }

  return ok({
    amount: quantity.amount * TO_BASE[quantity.unit],
    unit: BASE_UNIT_BY_KIND[kind],
  });
}

/**
 * Zmienia rodzaj ilości kanonicznej — potrzebne, gdy przepis żąda mililitrów,
 * a stan spiżarni jest w gramach. Wymaga danych produktu: gęstości dla
 * masa ⇄ objętość, gramatury sztuki dla sztuk.
 */
export function convert(
  from: CanonicalQuantity,
  toUnit: BaseUnit,
  measurement?: ProductMeasurement,
): ConversionResult {
  const invalid = validateAmount(from.amount);
  if (invalid) {
    return err(invalid);
  }

  if (from.unit === toUnit) {
    return ok({amount: from.amount, unit: toUnit});
  }

  const grams = toGrams(from, measurement);
  if (!grams.ok) {
    return grams;
  }

  if (toUnit === 'g') {
    return grams;
  }

  if (toUnit === 'ml') {
    const density = measurement?.density;
    if (!density) {
      return err('missing_density');
    }
    return ok({amount: grams.value.amount / density, unit: 'ml'});
  }

  const pieceGrams = measurement?.piece?.grams;
  if (!pieceGrams) {
    return err('missing_piece_grams');
  }
  return ok({amount: grams.value.amount / pieceGrams, unit: 'piece'});
}

/** Masa jest osią przeliczeń — objętość i sztuki prowadzą przez gramy. */
function toGrams(
  from: CanonicalQuantity,
  measurement?: ProductMeasurement,
): ConversionResult {
  if (from.unit === 'g') {
    return ok(from);
  }

  if (from.unit === 'ml') {
    const density = measurement?.density;
    if (!density) {
      return err('missing_density');
    }
    return ok({amount: from.amount * density, unit: 'g'});
  }

  const pieceGrams = measurement?.piece?.grams;
  if (!pieceGrams) {
    return err('missing_piece_grams');
  }
  return ok({amount: from.amount * pieceGrams, unit: 'g'});
}

/** Skalowanie ilości, np. przepisu na inną liczbę porcji. */
export function scaleQuantity(quantity: Quantity, factor: number): Quantity {
  return {amount: quantity.amount * factor, unit: quantity.unit};
}

/**
 * Przelicza ilość kanoniczną na jednostkę wygodną do pokazania lub kupienia.
 * Zwraca ilość w podanej jednostce, bez zaokrąglania — zaokrąglenie zależy od
 * kontekstu (prezentacja vs. zakupy) i należy do warstwy wyżej.
 */
export function fromCanonical(
  canonical: CanonicalQuantity,
  unit: Unit,
  measurement?: ProductMeasurement,
): Result<Quantity, ConversionErrorCode> {
  const kind = UNIT_KIND[unit];

  if (kind === 'package') {
    const pkg = measurement?.package;
    if (!pkg) {
      return err('missing_package_size');
    }
    const perPackage = toCanonical({amount: 1, unit: pkg.unit}, measurement);
    if (!perPackage.ok) {
      return perPackage;
    }
    const inPackageBase = convert(canonical, perPackage.value.unit, measurement);
    if (!inPackageBase.ok) {
      return inPackageBase;
    }
    const packageCanonical = perPackage.value.amount * pkg.amount;
    if (packageCanonical <= 0) {
      return err('invalid_package_definition');
    }
    return ok({
      amount: inPackageBase.value.amount / packageCanonical,
      unit: 'package',
    });
  }

  const baseUnit = BASE_UNIT_BY_KIND[kind];
  const inBase = convert(canonical, baseUnit, measurement);
  if (!inBase.ok) {
    return inBase;
  }
  return ok({amount: inBase.value.amount / TO_BASE[unit], unit});
}
