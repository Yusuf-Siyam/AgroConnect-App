/**
 * Nakshi Haat design tokens.
 * Tailwind equivalents live in tailwind.config.js; this module provides runtime values.
 */

export const palette = {
  neel: '#17224D',
  muted: '#4A5375',
  subtle: '#5F6785',
  kapor: '#F3F5F1',
  surface: '#FFFFFF',
  line: '#DDE1D8',
  holud: '#F2B233',
  holudTint: '#FDF0CF',
  sindur: '#B4302F',
  sindurTint: '#FBE7E5',
  inputBg: '#FAFBF9',
} as const;

export type RoleKey = 'farmer' | 'buyer' | 'transporter' | 'admin';

export const roleThreads: Record<
  RoleKey,
  { onLight: string; onNeel: string; tint: string; label: string }
> = {
  farmer: { onLight: '#126B47', onNeel: '#7FD6A8', tint: '#E3F1E9', label: 'paddy' },
  buyer: { onLight: '#6B2D78', onNeel: '#E3ADEB', tint: '#F3E6F5', label: 'brinjal' },
  transporter: { onLight: '#0B6686', onNeel: '#7FD0EC', tint: '#E0F0F6', label: 'river' },
  admin: { onLight: '#2F3F86', onNeel: '#B9C5FF', tint: '#E6E9F8', label: 'ink blue' },
} as const;

export const statusColors = {
  done: '#126B47', // paddy
  pending: '#F2B233', // holud
  inTransit: '#0B6686', // river
  rejected: '#B4302F', // sindur
} as const;

export const cropBands = {
  grain: '#9A6B00',
  vegetable: '#126B47',
  fruit: '#C65D00',
  spice: '#B4302F',
  fish: '#0B6686',
  other: '#5F6785',
} as const;

export const fontFamilies = {
  anek: {
    regular: 'AnekBangla_400Regular',
    medium: 'AnekBangla_500Medium',
    semibold: 'AnekBangla_600SemiBold',
    bold: 'AnekBangla_700Bold',
  },
  hind: {
    regular: 'HindSiliguri_400Regular',
    medium: 'HindSiliguri_500Medium',
    semibold: 'HindSiliguri_600SemiBold',
    bold: 'HindSiliguri_700Bold',
  },
} as const;

/**
 * Legacy-compatible theme object. Existing code references theme.colors.* widely;
 * keep aliases mapped to the Nakshi Haat palette to avoid a risky mass rename.
 */
export const theme = {
  colors: {
    // Nakshi Haat canonical
    neel: palette.neel,
    kapor: palette.kapor,
    surface: palette.surface,
    line: palette.line,
    muted: palette.muted,
    subtle: palette.subtle,
    holud: palette.holud,
    holudTint: palette.holudTint,
    sindur: palette.sindur,
    sindurTint: palette.sindurTint,
    inputBg: palette.inputBg,

    // role/status helpers
    threadFarmer: roleThreads.farmer.onLight,
    threadBuyer: roleThreads.buyer.onLight,
    threadTransporter: roleThreads.transporter.onLight,
    threadAdmin: roleThreads.admin.onLight,

    // Back-compat aliases (used across existing screens/components)
    primary: roleThreads.farmer.onLight,
    primaryDark: '#0E5A3B',
    secondary: palette.neel,
    accent: roleThreads.farmer.onNeel,
    primarySoft: roleThreads.farmer.tint,
    canvas: palette.kapor,
    surfaceMuted: '#F6F8F5',
    ink: palette.neel,
    lineSoft: '#E8ECE6',
    danger: palette.sindur,
    dangerSoft: palette.sindurTint,
    warning: palette.holud,
    warningSoft: palette.holudTint,
    success: statusColors.done,
    successSoft: '#E3F1E9',
    info: statusColors.inTransit,
    infoSoft: '#E0F0F6',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  radius: {
    sm: 8,
    md: 10,
    card: 14,
    lg: 16,
    section: 20,
    xl: 24,
  },
} as const;

export type Theme = typeof theme;
