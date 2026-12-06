/**
 * Design tokens derived from the dark-theme sample UI.
 * All screens use these values so the look stays consistent.
 */

export const Colors = {
  // Backgrounds
  bg: '#0D0D0D',          // deepest background
  surface: '#1A1A1A',     // card / sheet surface
  surfaceAlt: '#222222',  // slightly lighter card
  surfaceBorder: '#2A2A2A',

  // Brand / accent
  orange: '#F97316',      // fire streak accent (orange-500)
  orangeLight: '#FB923C', // lighter variant for glows
  orangeDim: '#7C3D12',   // muted orange for inactive streak dots

  // Semantic
  success: '#22C55E',
  error: '#EF4444',
  warning: '#F59E0B',

  // Text
  textPrimary: '#FFFFFF',
  textSecondary: '#A1A1AA',   // zinc-400
  textMuted: '#52525B',       // zinc-600

  // Misc
  white: '#FFFFFF',
  transparent: 'transparent',

  // Tab bar
  tabActive: '#FFFFFF',
  tabInactive: '#52525B',
};

export const Typography = {
  // Font families (uses system defaults; swap to custom font later)
  fontRegular: undefined,
  fontMedium: undefined,
  fontSemiBold: undefined,
  fontBold: undefined,

  // Sizes
  xs: 11,
  sm: 13,
  base: 15,
  md: 17,
  lg: 20,
  xl: 24,
  '2xl': 28,
  '3xl': 34,
  '4xl': 42,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 56,
};

export const Shadow = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  glow: {
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
  },
};
