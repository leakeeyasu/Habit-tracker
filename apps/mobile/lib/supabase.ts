import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

// ─── Secure storage adapter for Supabase session ─────────────────────────────
// expo-secure-store keys must be <= 255 chars and contain only alphanumeric + ._-
// Supabase uses keys like "sb-<ref>-auth-token" which are fine.

const SecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      if (Platform.OS === 'web') return localStorage.getItem(key);
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    try {
      if (Platform.OS === 'web') { localStorage.setItem(key, value); return; }
      await SecureStore.setItemAsync(key, value);
    } catch {}
  },
  removeItem: async (key: string): Promise<void> => {
    try {
      if (Platform.OS === 'web') { localStorage.removeItem(key); return; }
      await SecureStore.deleteItemAsync(key);
    } catch {}
  },
};

// ─── Supabase client ──────────────────────────────────────────────────────────

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionFromUrl: false,
    storage: SecureStoreAdapter,
  },
});

// Keep session alive when app returns to foreground
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});

// ─── Auth helpers ─────────────────────────────────────────────────────────────

export async function signUp(email: string, password: string, displayName: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });
  if (error) throw error;

  if (data.user) {
    // Upsert user profile row
    const { error: uErr } = await supabase.from('users').upsert({
      id: data.user.id,
      email,
      display_name: displayName,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC',
    }, { onConflict: 'id' });
    if (uErr) console.warn('users upsert:', uErr.message);

    // Create default free subscription
    const { error: sErr } = await supabase.from('subscriptions').upsert({
      user_id: data.user.id,
      plan: 'free',
      status: 'active',
    }, { onConflict: 'user_id' });
    if (sErr) console.warn('subscriptions upsert:', sErr.message);
  }

  return data;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getCurrentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}
