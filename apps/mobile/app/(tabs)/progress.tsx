import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../constants/theme';
import { useTheme } from '../../lib/ThemeContext';
import { supabase } from '../../lib/supabase';
import { useUser } from '../../lib/UserContext';

// ─── Inline shared logic (avoids Metro monorepo path issues) ─────────────────

type BadgeKey = 'first_checkin'|'streak_7'|'streak_30'|'streak_100'|'level_5'|'level_10'|'perfect_week';

function heatmapIntensity(habits: any[], logs: any[], date: string): 0|1|2|3|4 {
  // Only count 'habit' kind, not tasks
  const habitOnly = habits.filter(h => h.kind === 'habit' || !h.kind);
  const scheduled = habitOnly.filter(h =>
    h.scheduleType === 'daily' ||
    (h.weekdays ?? []).includes(new Date(date + 'T12:00:00').getDay())
  );

  // If no habits scheduled that day, check if there are any logs (fallback)
  if (scheduled.length === 0) {
    const anyLogs = logs.filter((l: any) => l.localDate === date);
    if (anyLogs.length === 0) return 0;
    return 2; // has logs but no scheduled habit — still show some activity
  }

  const done = scheduled.filter(h =>
    logs
      .filter((l: any) => l.habitId === h.id && l.localDate === date)
      .reduce((s: number, l: any) => s + l.count, 0) >= h.targetPerDay
  ).length;

  const r = done / scheduled.length;
  if (r === 0) {
    // Check if there are ANY logs for this date (partial check-in)
    const anyLogs = logs.filter((l: any) => l.localDate === date);
    if (anyLogs.length > 0) return 1;
    return 0;
  }
  if (r < 0.25) return 1;
  if (r < 0.5) return 2;
  if (r < 1) return 3;
  return 4;
}

function computeEarnedBadges(habits: any[], logs: any[], today: string, totalXp: number): Set<BadgeKey> {
  const earned = new Set<BadgeKey>();
  const level = Math.floor(Math.sqrt(totalXp / 100)) + 1;
  if (logs.length > 0) earned.add('first_checkin');
  if (level >= 5) earned.add('level_5');
  if (level >= 10) earned.add('level_10');
  // streak check
  for (const h of habits) {
    let streak = 0;
    for (let i = 1; i < 365; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const date = d.toISOString().slice(0,10);
      const dow = new Date(date+'T12:00:00').getDay();
      const scheduled = h.scheduleType === 'daily' || (h.weekdays??[]).includes(dow);
      if (!scheduled) continue;
      const done = logs.filter((l:any) => l.habitId === h.id && l.localDate === date).reduce((s:number,l:any)=>s+l.count,0) >= h.targetPerDay;
      if (done) streak++; else break;
    }
    if (streak >= 7) earned.add('streak_7');
    if (streak >= 30) earned.add('streak_30');
    if (streak >= 100) earned.add('streak_100');
  }
  // perfect week
  let perfectWeek = habits.length > 0;
  for (let i = 1; i <= 7 && perfectWeek; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const date = d.toISOString().slice(0,10);
    const dow = new Date(date+'T12:00:00').getDay();
    const scheduled = habits.filter(h => h.scheduleType==='daily'||(h.weekdays??[]).includes(dow));
    if (scheduled.length === 0) continue;
    const allDone = scheduled.every((h:any) => logs.filter((l:any)=>l.habitId===h.id&&l.localDate===date).reduce((s:number,l:any)=>s+l.count,0) >= h.targetPerDay);
    if (!allDone) perfectWeek = false;
  }
  if (perfectWeek && habits.length > 0) earned.add('perfect_week');
  return earned;
}

const { width: SW } = Dimensions.get('window');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isoDate(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function computeCurrentStreak(habits: Habit[], logs: HabitLog[]): number {
  if (habits.length === 0) return 0;
  let streak = 0;
  for (let i = 1; i < 365; i++) {
    const date = isoDate(-i);
    const dow = new Date(date + 'T12:00:00').getDay();
    const scheduled = habits.filter(h =>
      h.scheduleType === 'daily' || (h.weekdays ?? []).includes(dow)
    );
    if (scheduled.length === 0) continue;
    const allDone = scheduled.every(h => {
      const total = logs.filter(l => l.habitId === h.id && l.localDate === date)
        .reduce((s, l) => s + l.count, 0);
      return total >= h.targetPerDay;
    });
    if (allDone) streak++;
    else break;
  }
  return streak;
}

// ─── Heatmap ──────────────────────────────────────────────────────────────────

const INTENSITY_OPACITY = [0.05, 0.3, 0.55, 0.75, 1.0];
const CELL = Math.floor((SW - Spacing.base * 2 - 2) / 54);
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function buildWeeks(): string[][] {
  const weeks: string[][] = [];
  const today = new Date(); today.setHours(0,0,0,0);
  const start = new Date(today);
  start.setDate(start.getDate() - 364);
  start.setDate(start.getDate() - start.getDay());
  const cursor = new Date(start);
  while (cursor <= today) {
    const week: string[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(cursor.toISOString().slice(0,10));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

function Heatmap({ habits, logs }: { habits: Habit[]; logs: HabitLog[] }) {
  const { colors: Colors } = useTheme();
  const weeks = buildWeeks();
  const today = isoDate(0);
  return (
    <View style={hm.wrap}>
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {weeks.map((week, wi) => (
          <View key={wi} style={{ flexDirection: 'column', gap: 2 }}>
            {week.map((date) => {
              const isFuture = date > today;
              const intensity = isFuture ? 0 : heatmapIntensity(habits, logs, date);
              const bgColor = isFuture || intensity === 0
                ? Colors.surfaceBorder
                : Colors.orange + Math.round(INTENSITY_OPACITY[intensity] * 255).toString(16).padStart(2, '0');
              return (
                <View
                  key={date}
                  style={[hm.cell, { backgroundColor: bgColor }]}
                />
              );
            })}
          </View>
        ))}
      </View>
      <View style={hm.legend}>
        <Text style={[hm.legendText, { color: Colors.textMuted }]}>Less</Text>
        {[0,1,2,3,4].map(i => (
          <View key={i} style={[hm.legendCell, { backgroundColor: Colors.orange + Math.round(INTENSITY_OPACITY[i] * 255).toString(16).padStart(2,'0') }]} />
        ))}
        <Text style={[hm.legendText, { color: Colors.textMuted }]}>More</Text>
      </View>
    </View>
  );
}

const hm = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  cell: { width: CELL, height: CELL, borderRadius: 2 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'flex-end' },
  legendText: { color: Colors.textMuted, fontSize: Typography.xs },
  legendCell: { width: 10, height: 10, borderRadius: 2 },
});

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, suffix, icon, color }: { label: string; value: string; suffix: string; icon: string; color: string }) {
  const { colors: Colors } = useTheme();
  return (
    <View style={[sc.card, { borderLeftColor: color, borderLeftWidth: 3 }, { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder }]}>
      <Ionicons name={icon as any} size={20} color={color} />
      <Text style={[sc.value, { color: Colors.textPrimary }]}>{value}{suffix ? <Text style={[sc.suffix, { color: Colors.textSecondary }]}> {suffix}</Text> : null}</Text>
      <Text style={[sc.label, { color: Colors.textSecondary }]}>{label}</Text>
    </View>
  );
}
const sc = StyleSheet.create({
  card: { flex: 1, backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.xs, borderWidth: 1, borderColor: Colors.surfaceBorder, ...Shadow.card },
  value: { color: Colors.textPrimary, fontSize: Typography.xl, fontWeight: '700' },
  suffix: { color: Colors.textSecondary, fontSize: Typography.sm, fontWeight: '400' },
  label: { color: Colors.textSecondary, fontSize: Typography.xs },
});

// ─── Badge keys ───────────────────────────────────────────────────────────────

const BADGE_META: Record<string, { label: string; icon: string }> = {
  first_checkin: { label: 'First Check-in', icon: 'sparkles' },
  streak_7:      { label: '7-Day Streak',   icon: 'flame' },
  streak_30:     { label: '30-Day Streak',  icon: 'bonfire-outline' },
  streak_100:    { label: '100-Day Streak', icon: 'trophy' },
  level_5:       { label: 'Level 5',        icon: 'star' },
  level_10:      { label: 'Level 10',       icon: 'star' },
  perfect_week:  { label: 'Perfect Week',   icon: 'ribbon' },
};

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function ProgressScreen() {
  const { colors: Colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Theme color overrides layered on top of the static StyleSheet
  const t = {
    root: { backgroundColor: Colors.bg },
    title: { color: Colors.textPrimary },
    subtitle: { color: Colors.textSecondary },
    card: { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder },
    cardTitle: { color: Colors.textPrimary },
    levelSub: { color: Colors.textSecondary },
    xpBg: { backgroundColor: Colors.surfaceAlt },
    xpHint: { color: Colors.textMuted },
    badgeLabel: { color: Colors.textSecondary },
  };

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const uid = session.user.id;

    const [habitsRes, logsRes] = await Promise.all([
      supabase.from('habits').select('*').eq('user_id', uid).is('archived_at', null),
      supabase.from('habit_logs').select('*').eq('user_id', uid)
        .gte('local_date', isoDate(-365)),
    ]);

    if (habitsRes.data) {
      // Map snake_case DB columns to camelCase shared types
      setHabits(habitsRes.data.map((h: any) => ({
        id: h.id, userId: h.user_id, title: h.title, kind: h.kind,
        scheduleType: h.schedule_type, weekdays: h.weekdays ?? [],
        targetPerDay: h.target_per_day, isCore: h.is_core,
        color: h.color, icon: h.icon, reminderTimes: h.reminder_times ?? [],
        dueDate: h.due_date, archivedAt: h.archived_at,
        createdAt: h.created_at, updatedAt: h.updated_at,
      })));
    }
    if (logsRes.data) {
      setLogs(logsRes.data.map((l: any) => ({
        id: l.id, habitId: l.habit_id, userId: l.user_id,
        localDate: l.local_date, count: l.count,
        completedAt: l.completed_at, createdAt: l.created_at,
      })));
    }
  }, []);

  useEffect(() => { load().finally(() => setLoading(false)); }, [load]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.root, t.root]} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color={Colors.orange} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const today = isoDate(0);
  const totalXp = user?.totalXp ?? 0;
  const level = user?.level ?? 1;
  const xpProgress = user?.xpProgress ?? 0;
  const xpNext = user?.xpForNextLevel ?? 100;
  const streak = computeCurrentStreak(habits, logs);
  const totalCheckins = logs.length;
  const earnedBadges = computeEarnedBadges(habits, logs, today, totalXp);

  const STATS = [
    { label: 'Current Streak', value: `${streak}`, suffix: 'days', icon: 'flame', color: Colors.orange },
    { label: 'Total Check-ins', value: `${totalCheckins}`, suffix: '', icon: 'checkmark-circle', color: Colors.success },
    { label: 'XP Points', value: totalXp.toLocaleString(), suffix: 'xp', icon: 'star', color: '#8B5CF6' },
    { label: 'Active Habits', value: `${habits.length}`, suffix: '', icon: 'heart', color: '#3B82F6' },
  ];

  return (
    <SafeAreaView style={[styles.root, t.root]} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={Colors.orange} />}
      >
        <Text style={[styles.title, t.title]}>Progress</Text>
        <Text style={[styles.subtitle, t.subtitle]}>52-week activity overview</Text>

        {/* Heatmap */}
        <View style={[styles.card, t.card]}>
          <Text style={[styles.cardTitle, t.cardTitle]}>Activity Heatmap</Text>
          <Heatmap habits={habits} logs={logs} />
        </View>

        {/* Stats */}
        <View style={styles.statsGrid}>
          <View style={styles.statsRow}>
            <StatCard {...STATS[0]} />
            <StatCard {...STATS[1]} />
          </View>
          <View style={styles.statsRow}>
            <StatCard {...STATS[2]} />
            <StatCard {...STATS[3]} />
          </View>
        </View>

        {/* Level */}
        <View style={[styles.card, t.card]}>
          <View style={styles.levelRow}>
            <View>
              <Text style={[styles.cardTitle, t.cardTitle]}>Level {level}</Text>
              <Text style={[styles.levelSub, t.levelSub]}>
                {totalXp.toLocaleString()} / {xpNext.toLocaleString()} XP
              </Text>
            </View>
            <View style={styles.levelBadge}>
              <Ionicons name="star" size={20} color="#8B5CF6" />
              <Text style={styles.levelNum}>{level}</Text>
            </View>
          </View>
          <View style={[styles.xpBg, t.xpBg]}>
            <View style={[styles.xpFill, { width: `${xpProgress * 100}%` }]} />
          </View>
          <Text style={[styles.xpHint, t.xpHint]}>
            {(xpNext - totalXp).toLocaleString()} XP to Level {level + 1}
          </Text>
        </View>

        {/* Badges */}
        <View style={[styles.card, t.card]}>
          <Text style={[styles.cardTitle, t.cardTitle]}>
            Badges{' '}
            <Text style={{ color: Colors.textMuted, fontWeight: '400', fontSize: Typography.sm }}>
              {earnedBadges.size}/{Object.keys(BADGE_META).length}
            </Text>
          </Text>
          <View style={styles.badgesGrid}>
            {Object.entries(BADGE_META).map(([key, meta]) => {
              const earned = earnedBadges.has(key as any);
              return (
                <View key={key} style={[styles.badgeItem, !earned && styles.badgeLocked]}>
                  <View style={[styles.badgeIcon, { backgroundColor: earned ? Colors.orange + '22' : Colors.surfaceAlt }]}>
                    <Ionicons name={meta.icon as any} size={22} color={earned ? Colors.orange : Colors.textMuted} />
                  </View>
                  <Text style={[styles.badgeLabel, t.badgeLabel, !earned && { color: Colors.textMuted }]} numberOfLines={2}>
                    {meta.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const BADGE_W = (SW - Spacing.base * 2 - Spacing.base * 2 - Spacing.base * 2) / 3;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, gap: Spacing.base },
  title: { color: Colors.textPrimary, fontSize: Typography['2xl'], fontWeight: '700' },
  subtitle: { color: Colors.textSecondary, fontSize: Typography.sm, marginTop: 2 },
  card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, borderWidth: 1, borderColor: Colors.surfaceBorder, gap: Spacing.base, ...Shadow.card },
  cardTitle: { color: Colors.textPrimary, fontSize: Typography.md, fontWeight: '600' },
  statsGrid: { gap: Spacing.sm },
  statsRow: { flexDirection: 'row', gap: Spacing.sm },
  levelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  levelSub: { color: Colors.textSecondary, fontSize: Typography.xs, marginTop: 2 },
  levelBadge: { width: 48, height: 48, borderRadius: Radius.full, backgroundColor: '#8B5CF6' + '22', alignItems: 'center', justifyContent: 'center', gap: 2 },
  levelNum: { color: '#8B5CF6', fontSize: Typography.xs, fontWeight: '700' },
  xpBg: { height: 8, backgroundColor: Colors.surfaceAlt, borderRadius: Radius.full, overflow: 'hidden' },
  xpFill: { height: '100%', backgroundColor: '#8B5CF6', borderRadius: Radius.full },
  xpHint: { color: Colors.textMuted, fontSize: Typography.xs, textAlign: 'right' },
  badgesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.base },
  badgeItem: { width: BADGE_W, alignItems: 'center', gap: Spacing.xs },
  badgeLocked: { opacity: 0.45 },
  badgeIcon: { width: 52, height: 52, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  badgeLabel: { color: Colors.textSecondary, fontSize: Typography.xs, textAlign: 'center', lineHeight: 16 },
});
