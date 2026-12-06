/**
 * ThemeContext — global dark/light theme toggle.
 * Persists the user's choice to SecureStore.
 * Any component calls useTheme() to get colors + toggle function.
 */
import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

// ─── Color palettes ───────────────────────────────────────────────────────────

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceAlt: string;
  surfaceBorder: string;
  orange: string;
  orangeLight: string;
  success: string;
  error: string;
  warning: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  white: string;
  tabActive: string;
  tabInactive: string;
}

export const DarkColors: ThemeColors = {
  bg:            '#0D0D0D',
  surface:       '#1A1A1A',
  surfaceAlt:    '#222222',
  surfaceBorder: '#2A2A2A',
  orange:        '#F97316',
  orangeLight:   '#FB923C',
  success:       '#22C55E',
  error:         '#EF4444',
  warning:       '#F59E0B',
  textPrimary:   '#FFFFFF',
  textSecondary: '#A1A1AA',
  textMuted:     '#52525B',
  white:         '#FFFFFF',
  tabActive:     '#FFFFFF',
  tabInactive:   '#52525B',
};

export const LightColors: ThemeColors = {
  bg:            '#F5F5F5',
  surface:       '#FFFFFF',
  surfaceAlt:    '#F0F0F0',
  surfaceBorder: '#E0E0E0',
  orange:        '#F97316',
  orangeLight:   '#FB923C',
  success:       '#16A34A',
  error:         '#DC2626',
  warning:       '#D97706',
  textPrimary:   '#0D0D0D',
  textSecondary: '#52525B',
  textMuted:     '#A1A1AA',
  white:         '#FFFFFF',
  tabActive:     '#0D0D0D',
  tabInactive:   '#A1A1AA',
};

// ─── Context ──────────────────────────────────────────────────────────────────

type Mode = 'dark' | 'light';

interface ThemeContextValue {
  mode: Mode;
  colors: ThemeColors;
  isDark: boolean;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'dark',
  colors: DarkColors,
  isDark: true,
  toggle: () => {},
});

const STORAGE_KEY = 'habit-tracker-theme';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>('dark');

  useEffect(() => {
    // Load saved preference
    SecureStore.getItemAsync(STORAGE_KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark') setMode(saved);
    });
  }, []);

  function toggle() {
    setMode((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      SecureStore.setItemAsync(STORAGE_KEY, next);
      return next;
    });
  }

  return (
    <ThemeContext.Provider
      value={{
        mode,
        colors: mode === 'dark' ? DarkColors : LightColors,
        isDark: mode === 'dark',
        toggle,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
