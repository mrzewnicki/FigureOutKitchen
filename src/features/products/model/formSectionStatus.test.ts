import {
  hasMeasurementFormData,
  hasMicroFormData,
  hasNutritionFormData,
} from './formSectionStatus';

describe('formSectionStatus', () => {
  it('measurement — puste vs wypełnione', () => {
    expect(
      hasMeasurementFormData({
        density: '',
        pieceGrams: '  ',
        packageAmount: '',
      }),
    ).toBe(false);
    expect(
      hasMeasurementFormData({
        density: '1.03',
        pieceGrams: '',
        packageAmount: '',
      }),
    ).toBe(true);
  });

  it('nutrition — dowolne makro wystarczy', () => {
    expect(
      hasNutritionFormData({
        kcal: '',
        protein: '',
        fat: '',
        saturatedFat: '',
        carbs: '',
        sugars: '',
        fiber: '',
        salt: '',
        sodium: '',
      }),
    ).toBe(false);
    expect(
      hasNutritionFormData({
        kcal: '100',
        protein: '',
        fat: '',
        saturatedFat: '',
        carbs: '',
        sugars: '',
        fiber: '',
        salt: '',
        sodium: '',
      }),
    ).toBe(true);
  });

  it('micro — dowolne pole', () => {
    expect(hasMicroFormData({calcium: '', iron: ''})).toBe(false);
    expect(hasMicroFormData({calcium: '50', iron: ''})).toBe(true);
  });
});
