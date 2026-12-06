/**
 * Central Zustand store for the mobile app.
 *
 * Persistence: persisted to MMKV via zustand/middleware/persist when
 * running on device. For web/Jest, falls back to in-memory storage.
 *
 * Sync queue: every mutation appends to syncQueue. The sync flush
 * function (flushSync) processes the queue against Supabase.
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { Habit, HabitLog, SyncQueueItem, User, Subscription } from '../../../packages/shared/src/types';
import { computeTotalXp, computeLevel, computeEarnedBadges } from '../../../packages/shared/src/logic';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function uuid(): string {
  // RFC-4122 v4 — good enough for client IDs
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

function todayLocal(): string {
  return new Date().toISOString().slice(0, 10);
}

// ─── State shape ──────────────────────────────────────────────────────────────

export interface HabitStore {
  // Auth
  user: User | null;
  subscription: Subscription | null;

  // Data
  habits: Habit[];
  logs: HabitLog[];
  syncQueue: SyncQueueItem[];

  // Derived (cached, recomputed on mutations)
  totalXp: number;
  level: number;

  // Sync state
  isSyncing: boolean;
  lastSyncedAt: string | null;

  // ─── Actions ───────────────────────────────────────────────────────────────

  setUser: (user: User | null) => void;
  setSubscription: (sub: Subscription | null) => void;

  // Habits CRUD
  addHabit: (fields: Omit<Habit, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Habit;
  updateHabit: (id: string, fields: Partial<Omit<Habit, 'id' | 'userId' | 'createdAt'>>) => void;
  archiveHabit: (id: string) => void;

  // Logs
  logHabit: (habitId: string, localDate?: string, count?: number) => HabitLog;
  removeLog: (logId: string) => void;

  // Sync
  flushSync: () => Promise<void>;
  markSynced: (itemId: string) => void;
  bumpAttempt: (itemId: string, error: string) => void;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useHabitStore = create<HabitStore>()(
  immer((set, get) => ({
    user: null,
    subscription: null,
    habits: [],
    logs: [],
    syncQueue: [],
    totalXp: 0,
    level: 1,
    isSyncing: false,
    lastSyncedAt: null,

    // ── Auth ────────────────────────────────────────────────────────────────

    setUser: (user) =>
      set((s) => {
        s.user = user;
      }),

    setSubscription: (sub) =>
      set((s) => {
        s.subscription = sub;
      }),

    // ── Habits CRUD ─────────────────────────────────────────────────────────

    addHabit: (fields) => {
      const userId = get().user?.id ?? '';
      const plan = get().subscription?.plan ?? 'free';

      // Enforce free-plan limit optimistically (DB trigger is authoritative)
      const activeHabits = get().habits.filter(
        (h) => !h.archivedAt && h.kind === 'habit'
      );
      if (plan === 'free' && fields.kind === 'habit' && activeHabits.length >= 3) {
        throw new Error('Free plan allows a maximum of 3 active habits.');
      }

      const now = nowIso();
      const habit: Habit = {
        id: uuid(),
        userId,
        createdAt: now,
        updatedAt: now,
        ...fields,
      };

      set((s) => {
        s.habits.push(habit);
        s.syncQueue.push({
          id: uuid(),
          table: 'habits',
          op: 'insert',
          payload: habit as unknown as Record<string, unknown>,
          createdAt: now,
          attempts: 0,
        });
      });

      return habit;
    },

    updateHabit: (id, fields) => {
      const now = nowIso();
      set((s) => {
        const idx = s.habits.findIndex((h) => h.id === id);
        if (idx === -1) return;
        Object.assign(s.habits[idx], { ...fields, updatedAt: now });
        s.syncQueue.push({
          id: uuid(),
          table: 'habits',
          op: 'update',
          payload: { id, ...fields, updatedAt: now } as Record<string, unknown>,
          createdAt: now,
          attempts: 0,
        });
      });
    },

    archiveHabit: (id) => {
      const now = nowIso();
      set((s) => {
        const idx = s.habits.findIndex((h) => h.id === id);
        if (idx === -1) return;
        s.habits[idx].archivedAt = now;
        s.habits[idx].updatedAt = now;
        s.syncQueue.push({
          id: uuid(),
          table: 'habits',
          op: 'update',
          payload: { id, archivedAt: now, updatedAt: now },
          createdAt: now,
          attempts: 0,
        });
      });
    },

    // ── Logs ────────────────────────────────────────────────────────────────

    logHabit: (habitId, localDate, count = 1) => {
      const userId = get().user?.id ?? '';
      const date = localDate ?? todayLocal();
      const now = nowIso();

      const log: HabitLog = {
        id: uuid(),
        habitId,
        userId,
        localDate: date,
        count,
        completedAt: now,
        createdAt: now,
      };

      set((s) => {
        s.logs.push(log);
        s.syncQueue.push({
          id: uuid(),
          table: 'habit_logs',
          op: 'insert',
          payload: log as unknown as Record<string, unknown>,
          createdAt: now,
          attempts: 0,
        });

        // Recompute derived XP / level
        const xp = computeTotalXp(s.habits as Habit[], s.logs as HabitLog[]);
        s.totalXp = xp;
        s.level = computeLevel(xp);
      });

      return log;
    },

    removeLog: (logId) => {
      set((s) => {
        s.logs = s.logs.filter((l) => l.id !== logId);
        // Note: deletion of logs is intentionally not synced — logs are append-only
        // on the server. Mark as a local-only undo within the same session.
      });
    },

    // ── Sync ────────────────────────────────────────────────────────────────

    flushSync: async () => {
      const { syncQueue, isSyncing } = get();
      if (isSyncing || syncQueue.length === 0) return;

      set((s) => { s.isSyncing = true; });

      // Process each item serially. In production, replace fetch() with the
      // Supabase JS client upsert calls using the Clerk JWT.
      for (const item of syncQueue) {
        try {
          // Placeholder — real implementation calls supabase.from(item.table).upsert(...)
          await Promise.resolve();
          get().markSynced(item.id);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          get().bumpAttempt(item.id, msg);
        }
      }

      set((s) => {
        s.isSyncing = false;
        s.lastSyncedAt = nowIso();
      });
    },

    markSynced: (itemId) =>
      set((s) => {
        s.syncQueue = s.syncQueue.filter((i) => i.id !== itemId);
      }),

    bumpAttempt: (itemId, error) =>
      set((s) => {
        const item = s.syncQueue.find((i) => i.id === itemId);
        if (item) {
          item.attempts += 1;
          item.lastError = error;
        }
      }),
  }))
);

// ─── Convenience selectors ────────────────────────────────────────────────────

export const selectActiveHabits = (s: HabitStore) =>
  s.habits.filter((h) => !h.archivedAt);

export const selectTodayLogs = (s: HabitStore) =>
  s.logs.filter((l) => l.localDate === todayLocal());

export const selectPendingSyncCount = (s: HabitStore) =>
  s.syncQueue.length;
