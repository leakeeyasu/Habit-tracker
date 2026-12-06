import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

// ─── Secure storage adapter ───────────────────────────────────────────────────

const SecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      if (Platform.OS === 'web') return localStorage.getItem(key);
      return await SecureStore.getItemAsync(key);
    } catch { return null; }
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

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

// ─── Ensure user profile exists ───────────────────────────────────────────────
// Called before any write operation. Guarantees the users + subscriptions
// rows exist so foreign key constraints never fail.

export async function ensureUserProfile(session: { user: { id: string; email?: string; user_metadata?: any } }) {
  const uid = session.user.id;
  const email = session.user.email ?? '';
  const displayName =
    session.user.user_metadata?.display_name ||
    session.user.user_metadata?.full_name ||
    email.split('@')[0] ||
    'User';

  // Upsert users row
  await supabase.from('users').upsert(
    {
      id: uid,
      email,
      display_name: displayName,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC',
    },
    { onConflict: 'id' }
  );

  // Upsert subscriptions row
  await supabase.from('subscriptions').upsert(
    { user_id: uid, plan: 'free', status: 'active' },
    { onConflict: 'user_id' }
  );
}

// ─── Auth helpers ─────────────────────────────────────────────────────────────

export async function signUp(email: string, password: string, displayName: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });
  if (error) throw error;

  if (data.session) {
    // Session available immediately (email confirmation off) — create profile now
    await ensureUserProfile(data.session);
  }

  return data;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;

  // Always ensure profile exists on sign-in (covers accounts created before fix)
  if (data.session) {
    await ensureUserProfile(data.session);
  }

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
