/**
 * Status wypełnienia opcjonalnych sekcji formularza produktu
 * (dane do przeliczeń / makro / mikro) — na podstawie pól tekstowych UI.
 */

export function hasMeasurementFormData(fields: {
  density: string;
  pieceGrams: string;
  packageAmount: string;
}): boolean {
  return (
    fields.density.trim().length > 0 ||
    fields.pieceGrams.trim().length > 0 ||
    fields.packageAmount.trim().length > 0
  );
}

export function hasNutritionFormData(fields: {
  kcal: string;
  protein: string;
  fat: string;
  saturatedFat: string;
  carbs: string;
  sugars: string;
  fiber: string;
  salt: string;
  sodium: string;
}): boolean {
  return (
    fields.kcal.trim().length > 0 ||
    fields.protein.trim().length > 0 ||
    fields.fat.trim().length > 0 ||
    fields.saturatedFat.trim().length > 0 ||
    fields.carbs.trim().length > 0 ||
    fields.sugars.trim().length > 0 ||
    fields.fiber.trim().length > 0 ||
    fields.salt.trim().length > 0 ||
    fields.sodium.trim().length > 0
  );
}

export function hasMicroFormData(
  fields: Record<string, string>,
): boolean {
  return Object.values(fields).some(value => value.trim().length > 0);
}
