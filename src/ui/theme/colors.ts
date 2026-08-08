/**
 * Kolory semantyczne. Znaczenie jest globalne i opisane w docs/07-ui-ux.md:
 * success = dostępne / zbilansowane, warning = mało brakuje / kończy się termin,
 * danger = brak / przeterminowane, info = dane niepełne.
 * Kolorów znaczeniowych nie używamy dekoracyjnie.
 */

export interface ColorPalette {
  background: string;
  surface: string;
  surfaceVariant: string;
  outline: string;

  textPrimary: string;
  textSecondary: string;
  textDisabled: string;
  textOnPrimary: string;

  primary: string;
  primaryPressed: string;
  primarySoft: string;

  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;

  overlay: string;
}

export const lightColors: ColorPalette = {
  background: '#F7F6F2',
  surface: '#FFFFFF',
  surfaceVariant: '#EFEDE6',
  outline: '#DCD8CE',

  textPrimary: '#1E2420',
  textSecondary: '#5C635D',
  textDisabled: '#9BA19C',
  textOnPrimary: '#FFFFFF',

  primary: '#4C7A5A',
  primaryPressed: '#3D6349',
  primarySoft: '#E3EDE6',

  success: '#3F7D52',
  successSoft: '#E2EFE6',
  warning: '#A97516',
  warningSoft: '#F8EEDB',
  danger: '#B4453C',
  dangerSoft: '#F8E4E2',
  info: '#3E6480',
  infoSoft: '#E3EDF4',

  overlay: 'rgba(20, 24, 21, 0.45)',
};

export const darkColors: ColorPalette = {
  background: '#141815',
  surface: '#1D231F',
  surfaceVariant: '#262D28',
  outline: '#39413B',

  textPrimary: '#ECEFEC',
  textSecondary: '#A8B0AA',
  textDisabled: '#6C736E',
  textOnPrimary: '#0F1611',

  primary: '#8DC0A0',
  primaryPressed: '#79AC8C',
  primarySoft: '#25352B',

  success: '#84C097',
  successSoft: '#233329',
  warning: '#E0B45F',
  warningSoft: '#372E1C',
  danger: '#E38A80',
  dangerSoft: '#3A2523',
  info: '#8FB6D1',
  infoSoft: '#22303A',

  overlay: 'rgba(0, 0, 0, 0.6)',
};
