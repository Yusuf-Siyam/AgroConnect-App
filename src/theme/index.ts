/**
 * Shared design tokens. Tailwind equivalents are declared in tailwind.config.js;
 * this module is used where a native color value is required at runtime.
 */
export const theme = {
  colors: {
    primary: '#15803D',
    primaryDark: '#166534',
    secondary: '#0F3D2E',
    accent: '#22C55E',
    primarySoft: '#ECFDF3',
    canvas: '#F7FAF7',
    surface: '#FFFFFF',
    surfaceMuted: '#F2F7F3',
    ink: '#1A2421',
    muted: '#5B6B64',
    line: '#DCE7E0',
    lineSoft: '#E8EEEA',
    danger: '#DC2626',
    dangerSoft: '#FEF2F2',
    warning: '#D97706',
    warningSoft: '#FFFBEB',
    success: '#15803D',
    successSoft: '#ECFDF3',
    info: '#2563EB',
    infoSoft: '#EFF6FF',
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
    md: 12,
    lg: 16,
    xl: 24,
  },
} as const;
