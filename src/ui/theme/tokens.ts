import type { ColorSchemeName } from 'react-native';

export type ThemeMode = 'light' | 'dark';

export type AppPalette = {
  scheme: ColorSchemeName;
  canvas: string;
  surface: string;
  elevated: string;
  chrome: string;
  fg: string;
  fgSecondary: string;
  muted: string;
  border: string;
  accent: string;
  accentMuted: string;
  accentGlow: string;
  onAccent: string;
  success: string;
  warn: string;
  danger: string;
  info: string;
  shadow: string;
  scrim: string;
  dangerSurface: string;
  dangerBorder: string;
  onSolid: string;
};

export type AppRadii = {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  pill: number;
};

export type AppSpacing = {
  gutter: number;
  rowGap: number;
  sectionGap: number;
};

export const radii: AppRadii = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 8,
  pill: 999,
};

export const spacing: AppSpacing = {
  gutter: 20,
  rowGap: 10,
  sectionGap: 16,
};

const lightPalette: AppPalette = {
  scheme: 'light',
  canvas: '#F7F8FA',
  surface: '#FFFFFF',
  elevated: '#EEF0F2',
  chrome: '#FFFFFF',
  fg: '#202124',
  fgSecondary: '#3C4043',
  muted: '#6F7377',
  border: '#D9DDE1',
  accent: '#00796B',
  accentMuted: '#00897B',
  accentGlow: 'rgba(0, 121, 107, 0.22)',
  onAccent: '#FFFFFF',
  success: '#188038',
  warn: '#B06000',
  danger: '#C5221F',
  info: '#1A73E8',
  shadow: '#202124',
  scrim: 'rgba(32, 33, 36, 0.56)',
  dangerSurface: '#FCE8E6',
  dangerBorder: '#F4B4AE',
  onSolid: '#FFFFFF',
};

const darkPalette: AppPalette = {
  scheme: 'dark',
  canvas: '#121212',
  surface: '#1E1E1E',
  elevated: '#2A2A2A',
  chrome: '#181818',
  fg: '#EDEDED',
  fgSecondary: '#D0D0D0',
  muted: '#A3A3A3',
  border: '#3A3A3A',
  accent: '#4DB6AC',
  accentMuted: '#80CBC4',
  accentGlow: 'rgba(77, 182, 172, 0.24)',
  onAccent: '#062F2D',
  success: '#81C995',
  warn: '#FDD663',
  danger: '#F28B82',
  info: '#8AB4F8',
  shadow: '#050505',
  scrim: 'rgba(5, 5, 5, 0.68)',
  dangerSurface: '#3A211F',
  dangerBorder: '#7F3E38',
  onSolid: '#121212',
};

export function paletteForScheme(scheme: ColorSchemeName): AppPalette {
  return scheme === 'dark' ? darkPalette : lightPalette;
}
