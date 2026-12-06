// ─── Core domain types shared across mobile and web ──────────────────────────

export type Plan = 'free' | 'pro';
export type HabitKind = 'habit' | 'task';
export type ScheduleType = 'daily' | 'weekdays';

export interface User {
  id: string;             // Clerk sub
  email: string;
  displayName: string;
  avatarUrl?: string;
  timezone: string;
  totalXp: number;
  createdAt: string;
  updatedAt: string;
}

export interface Subscription {
  id: string;
  userId: string;
  plan: Plan;
  status: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
}

export interface Habit {
  id: string;             // client-generated UUID
  userId: string;
  title: string;
  kind: HabitKind;
  scheduleType: ScheduleType;
  weekdays: number[];     // 0 = Sunday … 6 = Saturday
  targetPerDay: number;
  isCore: boolean;
  color: string;
  icon: string;
  reminderTimes: string[];  // "HH:MM"
  dueDate?: string;         // tasks only, ISO date
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HabitLog {
  id: string;             // client-generated UUID (idempotency key)
  habitId: string;
  userId: string;
  localDate: string;      // "YYYY-MM-DD"
  count: number;
  completedAt: string;    // ISO timestamp
  createdAt: string;
}

export interface Reward {
  id: string;
  userId: string;
  type: 'badge' | 'level';
  key: string;            // e.g. "streak_7"
  earnedAt: string;
}

// ─── Sync queue ───────────────────────────────────────────────────────────────

export type SyncOp = 'insert' | 'update' | 'delete';

export interface SyncQueueItem {
  id: string;
  table: 'habits' | 'habit_logs';
  op: SyncOp;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError?: string;
}
