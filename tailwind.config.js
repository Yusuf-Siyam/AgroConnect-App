/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        primary: '#15803D',
        'primary-dark': '#166534',
        secondary: '#0F3D2E',
        accent: '#22C55E',
        'primary-soft': '#ECFDF3',
        canvas: '#F7FAF7',
        surface: '#FFFFFF',
        'surface-muted': '#F2F7F3',
        ink: '#1A2421',
        muted: '#5B6B64',
        line: '#DCE7E0',
        'line-soft': '#E8EEEA',
        danger: '#DC2626',
        'danger-soft': '#FEF2F2',
        warning: '#D97706',
        'warning-soft': '#FFFBEB',
        success: '#15803D',
        'success-soft': '#ECFDF3',
        info: '#2563EB',
        'info-soft': '#EFF6FF',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 61, 46, 0.04), 0 6px 16px rgba(15, 61, 46, 0.04)',
      },
    },
  },
  plugins: [],
};
