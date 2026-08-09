/**
 * Kompozycja przepisów jest ograniczona świadomie: trzy poziomy wystarczają na
 * „danie ← baza ← baza bazy", a każdy kolejny czyni widok kroków nieczytelnym
 * (docs/06-features/03-recipes.md).
 */
export const MAX_RECIPE_DEPTH = 3;

/** Kubełek `ALMOST` obejmuje przepisy, do których brakuje 1–3 składników. */
export const ALMOST_MISSING_LIMIT = 3;

/** Skala pilności terminu: produkt psujący się w ciągu tygodnia podbija ranking. */
export const EXPIRY_URGENCY_DAYS = 7;
