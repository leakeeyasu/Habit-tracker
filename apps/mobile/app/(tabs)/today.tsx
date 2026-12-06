import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../constants/theme';
import { useTheme } from '../../lib/ThemeContext';
import { supabase } from '../../lib/supabase';
import { useUser } from '../../lib/UserContext';

// ─── Types ────────────────────────────────────────────────────────────────────

type DayState = 'done' | 'missed' | 'today' | 'future';

interface WeekDay { short: string; date: string; state: DayState }
interface Habit { id: string; title: string; schedule_type: string; weekdays: number[]; target_per_day: number }
interface Log { habit_id: string; local_date: string; count: number }

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isoDate(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function buildWeek(habits: Habit[], logs: Log[]): WeekDay[] {
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const today = isoDate(0);

  return Array.from({ length: 7 }, (_, i) => {
    const date = isoDate(i - 6); // last 7 days ending today
    const dow = new Date(date + 'T12:00:00').getDay();
    const short = days[dow];

    if (date > today) return { short, date, state: 'future' as DayState };
    if (date === today) return { short, date, state: 'today' as DayState };

    // Check if any habit was scheduled and completed that day
    const scheduled = habits.filter(h => {
      if (h.schedule_type === 'daily') return true;
      return (h.weekdays ?? []).includes(dow);
    });
    if (scheduled.length === 0) return { short, date, state: 'future' as DayState };

    const allDone = scheduled.every(h => {
      const total = logs
        .filter(l => l.habit_id === h.id && l.local_date === date)
        .reduce((s, l) => s + l.count, 0);
      return total >= h.target_per_day;
    });

    return { short, date, state: allDone ? 'done' : 'missed' };
  });
}

function computeStreak(habits: Habit[], logs: Log[]): number {
  if (habits.length === 0) return 0;
  let streak = 0;
  const today = isoDate(0);

  for (let i = 0; i < 365; i++) {
    const date = isoDate(-i);
    const dow = new Date(date + 'T12:00:00').getDay();
    const scheduled = habits.filter(h =>
      h.schedule_type === 'daily' || (h.weekdays ?? []).includes(dow)
    );
    if (scheduled.length === 0) continue; // skip unscheduled days

    if (date === today) continue; // today doesn't break streak yet

    const allDone = scheduled.every(h => {
      const total = logs
        .filter(l => l.habit_id === h.id && l.local_date === date)
        .reduce((s, l) => s + l.count, 0);
      return total >= h.target_per_day;
    });

    if (allDone) streak++;
    else break;
  }
  return streak;
}

// ─── Day dot ──────────────────────────────────────────────────────────────────

function DayDot({ state }: { state: DayState }) {
  const { colors: Colors } = useTheme();
  if (state === 'done') return (
    <View style={dot.wrap}>
      <Ionicons name="flame" size={22} color={Colors.orange} />
    </View>
  );
  if (state === 'missed') return (
    <View style={[dot.wrap, dot.missed, { backgroundColor: Colors.error + '22' }]}>
      <Ionicons name="close" size={16} color={Colors.error} />
    </View>
  );
  if (state === 'today') return (
    <View style={[dot.wrap, dot.today, { backgroundColor: Colors.orange + '22', borderColor: Colors.orange }]}>
      <View style={[dot.todayDot, { backgroundColor: Colors.orange }]} />
    </View>
  );
  return <View style={[dot.wrap, dot.future, { backgroundColor: Colors.surfaceAlt }]} />;
}

const dot = StyleSheet.create({
  wrap: { width: 34, height: 34, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  missed: { backgroundColor: Colors.error + '22' },
  today: { backgroundColor: Colors.orange + '22', borderWidth: 1.5, borderColor: Colors.orange },
  todayDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.orange },
  future: { width: 24, height: 24, borderRadius: Radius.full, backgroundColor: Colors.surfaceAlt },
});

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function TodayScreen() {
  const { colors: Colors } = useTheme();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [checkedIn, setCheckedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const today = isoDate(0);

  // Theme color overrides layered on top of the static StyleSheet (which keeps layout/spacing)
  const t = {
    root: { backgroundColor: Colors.bg },
    card: { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder },
    title: { color: Colors.textPrimary },
    subtitle: { color: Colors.textSecondary },
    muted: { color: Colors.textMuted },
    avatar: { backgroundColor: Colors.orange + '22', borderColor: Colors.orange + '66' },
    avatarInitial: { color: Colors.orange },
    flameCircle: { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder },
    divider: { backgroundColor: Colors.surfaceBorder },
    checkInDone: { borderColor: Colors.success + '66', backgroundColor: Colors.success + '18' },
  };

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const uid = session.user.id;

    const [habitsRes, logsRes] = await Promise.all([
      supabase.from('habits').select('id,title,schedule_type,weekdays,target_per_day').eq('user_id', uid).is('archived_at', null),
      supabase.from('habit_logs').select('habit_id,local_date,count').eq('user_id', uid)
        .gte('local_date', isoDate(-30)),
    ]);

    if (habitsRes.data) setHabits(habitsRes.data as Habit[]);
    if (logsRes.data) {
      setLogs(logsRes.data as Log[]);
      // Check if already checked in today
      const todayLogs = logsRes.data.filter((l: Log) => l.local_date === today);
      setCheckedIn(todayLogs.length > 0);
    }
  }, [today]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function handleCheckIn() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || habits.length === 0) return;
    const uid = session.user.id;

    // Log count=1 for each habit scheduled today that isn't done yet
    const todayDow = new Date(today + 'T12:00:00').getDay();
    const scheduledToday = habits.filter(h =>
      h.schedule_type === 'daily' || (h.weekdays ?? []).includes(todayDow)
    );

    const inserts = scheduledToday.map(h => ({
      habit_id: h.id,
      user_id: uid,
      local_date: today,
      count: 1,
      completed_at: new Date().toISOString(),
    }));

    if (inserts.length > 0) {
      await supabase.from('habit_logs').insert(inserts);
      setCheckedIn(true);
      await load();
    }
  }

  // Computed values
  const streak = computeStreak(habits, logs);
  const weekDays = buildWeek(habits, logs);
  const todayLogs = logs.filter(l => l.local_date === today);
  const activeDays = new Set(logs.map(l => l.local_date)).size;
  const totalCheckins = logs.length;
  const habitsDoneToday = new Set(todayLogs.map(l => l.habit_id)).size;

  const SNAPSHOT = [
    { label: 'Active Days',   value: String(activeDays) },
    { label: 'Check-ins',     value: String(totalCheckins) },
    { label: 'Done Today',    value: String(habitsDoneToday) },
    { label: 'Streak',        value: `${streak}d` },
  ];

  if (loading) {
    return (
      <SafeAreaView style={[styles.root, t.root]} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color={Colors.orange} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, t.root]} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + Spacing.base }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.orange} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={[styles.screenTitle, t.title]}>Insights</Text>
            <Text style={[styles.screenSubtitle, t.subtitle]}>Data-driven recommendations for you</Text>
          </View>
          <Pressable
            style={[styles.avatar, t.avatar]}
            onPress={() => router.push('/(tabs)/profile')}
            hitSlop={8}
          >
            {user?.displayName ? (
              <Text style={[styles.avatarInitial, t.avatarInitial]}>
                {user.displayName.charAt(0).toUpperCase()}
              </Text>
            ) : (
              <Ionicons name="person" size={18} color={Colors.textSecondary} />
            )}
          </Pressable>
        </View>

        {/* Streak hero */}
        <View style={styles.streakHero}>
          <View style={[styles.flameCircle, t.flameCircle, Shadow.glow]}>
            <Ionicons name="flame" size={52} color={Colors.orange} />
          </View>
          <Text style={[styles.streakNumber, t.title]}>{streak}</Text>
          <Text style={[styles.streakLabel, t.title]}>Daily Streak</Text>
          {user?.displayName ? (
            <Text style={[styles.streakSub, t.subtitle]}>
              {"You're doing great, "}
              <Text style={[styles.streakName, t.title]}>{user.displayName}</Text>
            </Text>
          ) : null}
        </View>

        {/* Week row */}
        <View style={[styles.weekCard, t.card]}>
          {weekDays.map((d) => (
            <View key={d.date} style={styles.dayCol}>
              <Text style={[styles.dayShort, t.muted]}>{d.short}</Text>
              <DayDot state={d.state} />
            </View>
          ))}
        </View>

        {/* Snapshot */}
        <View style={[styles.snapshotCard, t.card]}>
          <View style={styles.snapshotHeader}>
            <Ionicons name="stats-chart-outline" size={14} color={Colors.orange} />
            <Text style={[styles.snapshotTitle, t.subtitle]}>Your Snapshot</Text>
          </View>
          <View style={styles.snapshotRow}>
            {SNAPSHOT.map((s, i) => (
              <React.Fragment key={s.label}>
                <View style={styles.snapStat}>
                  <Text style={[styles.snapValue, t.title]}>{s.value}</Text>
                  <Text style={[styles.snapLabel, t.subtitle]}>{s.label}</Text>
                </View>
                {i < SNAPSHOT.length - 1 && <View style={[styles.snapDivider, t.divider]} />}
              </React.Fragment>
            ))}
          </View>
        </View>

        {/* Spacer */}
        <View style={styles.spacer} />

        {/* Check-in button */}
        <TouchableOpacity
          style={[styles.checkInBtn, t.card, checkedIn && [styles.checkInBtnDone, t.checkInDone]]}
          onPress={handleCheckIn}
          activeOpacity={0.85}
          disabled={checkedIn || habits.length === 0}
        >
          {checkedIn ? (
            <>
              <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
              <Text style={[styles.checkInText, { color: Colors.success }]}>
                {"Today's Check-In Complete!"}
              </Text>
            </>
          ) : habits.length === 0 ? (
            <Text style={[styles.checkInText, { color: Colors.textMuted }]}>
              Add habits to check in
            </Text>
          ) : (
            <>
              <Ionicons name="add-circle-outline" size={20} color={Colors.textPrimary} />
              <Text style={[styles.checkInText, t.title]}>{"Complete Today's Check-In"}</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollView: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: Spacing.base, paddingTop: Spacing.base },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.lg },
  headerText: { flex: 1, marginRight: Spacing.md },
  screenTitle: { color: Colors.textPrimary, fontSize: Typography['2xl'], fontWeight: '700' },
  screenSubtitle: { color: Colors.textSecondary, fontSize: Typography.sm, marginTop: 2 },
  avatar: {
    width: 38, height: 38, borderRadius: Radius.full,
    backgroundColor: Colors.orange + '22', alignItems: 'center',
    justifyContent: 'center', borderWidth: 1.5, borderColor: Colors.orange + '66',
  },
  avatarInitial: {
    color: Colors.orange, fontSize: Typography.base, fontWeight: '700',
  },
  streakHero: { alignItems: 'center', paddingVertical: Spacing.lg, gap: Spacing.xs, marginBottom: Spacing.base },
  flameCircle: { width: 100, height: 100, borderRadius: Radius.full, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.surfaceBorder },
  streakNumber: { color: Colors.textPrimary, fontSize: Typography['4xl'], fontWeight: '800', lineHeight: 52 },
  streakLabel: { color: Colors.textPrimary, fontSize: Typography.lg, fontWeight: '600' },
  streakSub: { color: Colors.textSecondary, fontSize: Typography.sm, marginTop: Spacing.xs },
  streakName: { color: Colors.textPrimary, fontWeight: '600' },
  weekCard: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: Colors.surface, borderRadius: Radius.xl, paddingVertical: Spacing.base, paddingHorizontal: Spacing.md, marginBottom: Spacing.base, borderWidth: 1, borderColor: Colors.surfaceBorder, ...Shadow.card },
  dayCol: { alignItems: 'center', gap: Spacing.sm },
  dayShort: { color: Colors.textMuted, fontSize: Typography.xs, fontWeight: '500' },
  snapshotCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, marginBottom: Spacing.base, borderWidth: 1, borderColor: Colors.surfaceBorder, ...Shadow.card },
  snapshotHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginBottom: Spacing.md },
  snapshotTitle: { color: Colors.textSecondary, fontSize: Typography.sm, fontWeight: '600' },
  snapshotRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  snapStat: { flex: 1, alignItems: 'center', gap: 3 },
  snapValue: { color: Colors.textPrimary, fontSize: Typography.xl, fontWeight: '700' },
  snapLabel: { color: Colors.textSecondary, fontSize: Typography.xs, textAlign: 'center' },
  snapDivider: { width: 1, height: 36, backgroundColor: Colors.surfaceBorder },
  spacer: { flex: 1, minHeight: Spacing.xl },
  checkInBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, backgroundColor: Colors.surface, borderRadius: Radius.full, height: 56, borderWidth: 1, borderColor: Colors.surfaceBorder, marginBottom: Spacing.sm },
  checkInBtnDone: { borderColor: Colors.success + '66', backgroundColor: Colors.success + '18' },
  checkInText: { color: Colors.textPrimary, fontSize: Typography.base, fontWeight: '600' },
});
