/**
 * Tokeny projektowe. Źródło prawdy: docs/07-ui-ux.md.
 * Komponenty nie używają wartości surowych — wyłącznie tych tokenów.
 */

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  display: {fontSize: 28, lineHeight: 34, fontWeight: '700'},
  title: {fontSize: 22, lineHeight: 28, fontWeight: '700'},
  subtitle: {fontSize: 18, lineHeight: 24, fontWeight: '600'},
  body: {fontSize: 16, lineHeight: 22, fontWeight: '400'},
  bodyStrong: {fontSize: 16, lineHeight: 22, fontWeight: '600'},
  caption: {fontSize: 13, lineHeight: 18, fontWeight: '400'},
} as const;

export const duration = {
  fast: 120,
  base: 200,
  slow: 320,
} as const;

/** Minimalny obszar dotyku wg wytycznych dostępności. */
export const minTouchSize = 48;

export type SpacingToken = keyof typeof spacing;
export type RadiusToken = keyof typeof radius;
export type TypographyToken = keyof typeof typography;
