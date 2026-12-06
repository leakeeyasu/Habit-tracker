/**
 * Pure business-logic functions.
 * No side-effects, no imports from react or react-native.
 * Used by both mobile (Zustand) and web (server-side recompute).
 */

import type { Habit, HabitLog } from './types';

// ─── Schedule helpers ─────────────────────────────────────────────────────────

/**
 * Returns true if `habit` is scheduled on the given ISO date string.
 */
export function isScheduledOn(habit: Habit, isoDate: string): boolean {
  if (habit.archivedAt) return false;
  if (habit.kind === 'task') {
    return habit.dueDate === isoDate;
  }
  if (habit.scheduleType === 'daily') return true;
  // weekdays: 0 = Sunday
  const dow = new Date(isoDate + 'T00:00:00').getDay();
  return habit.weekdays.includes(dow);
}

// ─── Day completion ───────────────────────────────────────────────────────────

/**
 * Returns the total log count for a habit on a given date.
 */
export function dayCount(logs: HabitLog[], habitId: string, localDate: string): number {
  return logs
    .filter((l) => l.habitId === habitId && l.localDate === localDate)
    .reduce((sum, l) => sum + l.count, 0);
}

/**
 * Returns true if the habit is complete for the given date.
 */
export function isDayComplete(
  habit: Habit,
  logs: HabitLog[],
  localDate: string
): boolean {
  return dayCount(logs, habit.id, localDate) >= habit.targetPerDay;
}

// ─── Streak ───────────────────────────────────────────────────────────────────

/**
 * Computes the current streak for a habit as of `today`.
 * Off-day preservation: unscheduled days do not break or extend the streak.
 */
export function computeStreak(
  habit: Habit,
  logs: HabitLog[],
  today: string
): number {
  let streak = 0;
  const cursor = new Date(today + 'T00:00:00');

  for (let i = 0; i < 365; i++) {
    const dateStr = cursor.toISOString().slice(0, 10);
    if (isScheduledOn(habit, dateStr)) {
      if (isDayComplete(habit, logs, dateStr)) {
        streak++;
      } else if (dateStr === today) {
        // Today not yet complete — streak continues from yesterday
      } else {
        break;
      }
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// ─── XP ───────────────────────────────────────────────────────────────────────

/**
 * XP earned when a single habit first completes its daily target.
 */
export const XP_PER_HABIT = 10;

/**
 * Bonus XP when ALL habits scheduled for the day are complete.
 */
export const XP_ALL_DONE_BONUS = 25;

/**
 * Recompute total XP from scratch based on logs.
 * For each day a habit first hits its target → +10 XP.
 * For each day all scheduled habits are complete → +25 XP bonus.
 */
export function computeTotalXp(habits: Habit[], logs: HabitLog[]): number {
  // Collect all unique local dates from logs
  const dates = [...new Set(logs.map((l) => l.localDate))].sort();
  let xp = 0;

  for (const date of dates) {
    const scheduled = habits.filter((h) => isScheduledOn(h, date));
    if (scheduled.length === 0) continue;

    let allDone = true;
    for (const h of scheduled) {
      if (isDayComplete(h, logs, date)) {
        xp += XP_PER_HABIT;
      } else {
        allDone = false;
      }
    }
    if (allDone) xp += XP_ALL_DONE_BONUS;
  }
  return xp;
}

// ─── Level ────────────────────────────────────────────────────────────────────

/** Derives level from total XP. Level = floor(sqrt(xp / 100)) + 1 */
export function computeLevel(totalXp: number): number {
  return Math.floor(Math.sqrt(totalXp / 100)) + 1;
}

/** XP needed to reach a given level (threshold). */
export function xpForLevel(level: number): number {
  return Math.pow(level - 1, 2) * 100;
}

// ─── Heatmap intensity ────────────────────────────────────────────────────────

/**
 * Intensity 0–4 for a given date, based on the fraction of scheduled
 * habits that are complete.
 */
export function heatmapIntensity(
  habits: Habit[],
  logs: HabitLog[],
  date: string
): 0 | 1 | 2 | 3 | 4 {
  const scheduled = habits.filter((h) => isScheduledOn(h, date));
  if (scheduled.length === 0) return 0;
  const done = scheduled.filter((h) => isDayComplete(h, logs, date)).length;
  const ratio = done / scheduled.length;
  if (ratio === 0) return 0;
  if (ratio < 0.25) return 1;
  if (ratio < 0.5) return 2;
  if (ratio < 1) return 3;
  return 4;
}

// ─── Badge eligibility ────────────────────────────────────────────────────────

export type BadgeKey =
  | 'first_checkin'
  | 'streak_7'
  | 'streak_30'
  | 'streak_100'
  | 'level_5'
  | 'level_10'
  | 'perfect_week';

/**
 * Returns the set of badge keys the user has earned.
 * Pass already-earned keys to skip recompute.
 */
export function computeEarnedBadges(
  habits: Habit[],
  logs: HabitLog[],
  today: string,
  totalXp: number
): Set<BadgeKey> {
  const earned = new Set<BadgeKey>();
  const level = computeLevel(totalXp);

  if (logs.length > 0) earned.add('first_checkin');
  if (level >= 5) earned.add('level_5');
  if (level >= 10) earned.add('level_10');

  // Streak-based: check each habit's streak
  for (const h of habits) {
    const streak = computeStreak(h, logs, today);
    if (streak >= 7) earned.add('streak_7');
    if (streak >= 30) earned.add('streak_30');
    if (streak >= 100) earned.add('streak_100');
  }

  // Perfect week: all 7 days in the last week had all habits done
  let perfectWeek = true;
  const weekStart = new Date(today + 'T00:00:00');
  weekStart.setDate(weekStart.getDate() - 6);
  for (let i = 0; i < 7; i++) {
    const dateStr = new Date(weekStart.getTime() + i * 86400000)
      .toISOString()
      .slice(0, 10);
    const scheduled = habits.filter((h) => isScheduledOn(h, dateStr));
    if (scheduled.length === 0) continue;
    const allDone = scheduled.every((h) => isDayComplete(h, logs, dateStr));
    if (!allDone) { perfectWeek = false; break; }
  }
  if (perfectWeek && habits.length > 0) earned.add('perfect_week');

  return earned;
}
