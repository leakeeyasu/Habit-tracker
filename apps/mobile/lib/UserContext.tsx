/**
 * UserContext — loads the current user's profile and subscription
 * from Supabase once after sign-in and makes it available to every screen.
 * Any screen can call useUser() to get name, email, plan, XP, level.
 */
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  timezone: string;
  totalXp: number;
  level: number;
  plan: 'free' | 'pro';
  xpForCurrentLevel: number;
  xpForNextLevel: number;
  xpProgress: number;       // 0–1
}

function computeLevel(xp: number) {
  return Math.floor(Math.sqrt(xp / 100)) + 1;
}
function xpForLevel(lvl: number) {
  return Math.pow(lvl - 1, 2) * 100;
}

interface UserContextValue {
  user: UserProfile | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

const UserContext = createContext<UserContextValue>({
  user: null,
  loading: true,
  refresh: async () => {},
});

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setUser(null);
      setLoading(false);
      return;
    }

    const uid = session.user.id;

    const [userRes, subRes] = await Promise.all([
      supabase.from('users').select('*').eq('id', uid).single(),
      supabase.from('subscriptions').select('plan').eq('user_id', uid).single(),
    ]);

    if (userRes.data) {
      const xp: number = userRes.data.total_xp ?? 0;
      const lvl = computeLevel(xp);
      const xpCurrent = xpForLevel(lvl);
      const xpNext = xpForLevel(lvl + 1);

      setUser({
        id: uid,
        email: userRes.data.email ?? session.user.email ?? '',
        displayName: userRes.data.display_name || session.user.user_metadata?.display_name || 'You',
        avatarUrl: userRes.data.avatar_url ?? null,
        timezone: userRes.data.timezone ?? 'UTC',
        totalXp: xp,
        level: lvl,
        plan: (subRes.data?.plan ?? 'free') as 'free' | 'pro',
        xpForCurrentLevel: xpCurrent,
        xpForNextLevel: xpNext,
        xpProgress: xpNext > xpCurrent ? (xp - xpCurrent) / (xpNext - xpCurrent) : 0,
      });
    } else {
      // Profile row doesn't exist yet (race condition on first sign-up)
      // Build from auth metadata
      const meta = session.user.user_metadata ?? {};
      setUser({
        id: uid,
        email: session.user.email ?? '',
        displayName: meta.display_name || session.user.email?.split('@')[0] || 'You',
        avatarUrl: null,
        timezone: 'UTC',
        totalXp: 0,
        level: 1,
        plan: 'free',
        xpForCurrentLevel: 0,
        xpForNextLevel: 100,
        xpProgress: 0,
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();

    // Re-load when auth state changes
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') load();
      if (event === 'SIGNED_OUT') { setUser(null); setLoading(false); }
    });

    return () => listener.subscription.unsubscribe();
  }, [load]);

  return (
    <UserContext.Provider value={{ user, loading, refresh: load }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  return useContext(UserContext);
}
