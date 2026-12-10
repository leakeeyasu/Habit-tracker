import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Dimensions,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../constants/theme';
import { useTheme } from '../../lib/ThemeContext';
import { supabase } from '../../lib/supabase';

const { width: SW } = Dimensions.get('window');

// ─── Types ────────────────────────────────────────────────────────────────────

interface Habit {
  id: string;
  title: string;
  color: string;
  icon: string;
  kind: string;
  schedule_type: string;
  weekdays: number[];
  target_per_day: number;
  is_core: boolean;
  created_at: string;
  archived_at: string | null;
}

interface Log {
  id: string;
  local_date: string;
  count: number;
  completed_at: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isoDate(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function computeStreak(logs: Log[], habit: Habit): number {
  let streak = 0;
  const logDates = new Set(logs.map(l => l.local_date));
  for (let i = 1; i < 365; i++) {
    const date = isoDate(-i);
    const dow = new Date(date + 'T12:00:00').getDay();
    const scheduled =
      habit.schedule_type === 'daily' || (habit.weekdays ?? []).includes(dow);
    if (!scheduled) continue;
    if (logDates.has(date)) streak++;
    else break;
  }
  return streak;
}

function longestStreak(logs: Log[], habit: Habit): number {
  if (logs.length === 0) return 0;
  const dates = [...new Set(logs.map(l => l.local_date))].sort();
  let best = 0, current = 0;
  for (let i = 0; i < dates.length; i++) {
    if (i === 0) { current = 1; continue; }
    const prev = new Date(dates[i - 1] + 'T12:00:00');
    const curr = new Date(dates[i] + 'T12:00:00');
    const diff = (curr.getTime() - prev.getTime()) / 86400000;
    if (diff === 1) current++;
    else current = 1;
    if (current > best) best = current;
  }
  return Math.max(best, current);
}

// ─── 12-week grid ─────────────────────────────────────────────────────────────

type CellState = 'done' | 'missed' | 'future';

function buildGrid(logs: Log[], habit: Habit): CellState[][] {
  const logDates = new Set(logs.map(l => l.local_date));
  const today = isoDate(0);
  const start = new Date(today + 'T12:00:00');
  start.setDate(start.getDate() - 83);
  start.setDate(start.getDate() - start.getDay()); // align Sunday

  const weeks: CellState[][] = [];
  const cursor = new Date(start);
  while (cursor <= new Date(today + 'T12:00:00')) {
    const week: CellState[] = [];
    for (let d = 0; d < 7; d++) {
      const dateStr = cursor.toISOString().slice(0, 10);
      const dow = cursor.getDay();
      const scheduled =
        habit.schedule_type === 'daily' || (habit.weekdays ?? []).includes(dow);
      if (dateStr > today) week.push('future');
      else if (!scheduled) week.push('future');
      else if (logDates.has(dateStr)) week.push('done');
      else week.push('missed');
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

const CELL_SIZE = Math.floor((SW - Spacing.base * 2 - Spacing.md * 2 - 14 - 2 * 12) / 13);

function StreakGrid({ weeks }: { weeks: CellState[][] }) {
  const { colors: C } = useTheme();
  return (
    <View style={sg.wrap}>
      <View style={sg.dayCol}>
        {['S','M','T','W','T','F','S'].map((d, i) => (
          <Text key={i} style={[sg.dayLabel, { color: C.textMuted }]}>{i % 2 === 1 ? d : ''}</Text>
        ))}
      </View>
      <View style={sg.cols}>
        {weeks.map((week, wi) => (
          <View key={wi} style={sg.col}>
            {week.map((state, di) => (
              <View
                key={di}
                style={[
                  sg.cell,
                  { backgroundColor: C.surfaceAlt },
                  state === 'done' && { backgroundColor: C.orange },
                  state === 'missed' && { backgroundColor: C.error + '44' },
                  state === 'future' && { backgroundColor: C.surfaceBorder },
                ]}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const sg = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: 2 },
  dayCol: { flexDirection: 'column', gap: 2, paddingTop: 0 },
  dayLabel: {
    fontSize: 9,
    width: 10, height: CELL_SIZE, lineHeight: CELL_SIZE, textAlign: 'center',
  },
  cols: { flexDirection: 'row', gap: 2, flex: 1 },
  col: { flexDirection: 'column', gap: 2 },
  cell: { width: CELL_SIZE, height: CELL_SIZE, borderRadius: 2 },
});

// ─── Stat pill ────────────────────────────────────────────────────────────────

function StatPill({ icon, label, value, color }: { icon: string; label: string; value: string; color: string }) {
  const { colors: C } = useTheme();
  return (
    <View style={[
      sp.wrap,
      { borderLeftColor: color, borderLeftWidth: 3, backgroundColor: C.surface, borderColor: C.surfaceBorder },
    ]}>
      <Ionicons name={icon as any} size={18} color={color} />
      <View>
        <Text style={[sp.value, { color: C.textPrimary }]}>{value}</Text>
        <Text style={[sp.label, { color: C.textSecondary }]}>{label}</Text>
      </View>
    </View>
  );
}
const sp = StyleSheet.create({
  wrap: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, ...Shadow.card,
  },
  value: { fontSize: Typography.md, fontWeight: '700' },
  label: { fontSize: Typography.xs, marginTop: 1 },
});

// ─── Log in button ────────────────────────────────────────────────────────────

function LogButton({ habit, onLogged }: { habit: Habit; onLogged: () => void }) {
  const { colors: C } = useTheme();
  const [loading, setLoading] = useState(false);
  const today = isoDate(0);

  async function handleLog() {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      await supabase.from('habit_logs').insert({
        habit_id: habit.id,
        user_id: session.user.id,
        local_date: today,
        count: 1,
        completed_at: new Date().toISOString(),
      });
      onLogged();
    } finally {
      setLoading(false);
    }
  }

  return (
    <TouchableOpacity
      style={[lb.btn, { backgroundColor: C.orange }]}
      onPress={handleLog}
      disabled={loading}
      activeOpacity={0.85}
    >
      {loading
        ? <ActivityIndicator color={C.white} size="small" />
        : <><Ionicons name="checkmark-circle-outline" size={18} color={C.white} />
           <Text style={[lb.text, { color: C.white }]}>Log Today</Text></>
      }
    </TouchableOpacity>
  );
}
const lb = StyleSheet.create({
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: Spacing.sm, borderRadius: Radius.full,
    height: 48, ...Shadow.card,
  },
  text: { fontSize: Typography.base, fontWeight: '700' },
});

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function HabitDetailScreen() {
  const { colors: C } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [habit, setHabit] = useState<Habit | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const [habitRes, logsRes] = await Promise.all([
      supabase.from('habits').select('*').eq('id', id).single(),
      supabase.from('habit_logs')
        .select('id,local_date,count,completed_at')
        .eq('habit_id', id)
        .order('local_date', { ascending: false })
        .limit(84), // 12 weeks
    ]);
    if (habitRes.data) setHabit(habitRes.data as Habit);
    if (logsRes.data) setLogs(logsRes.data as Log[]);
  }, [id]);

  useEffect(() => { load().finally(() => setLoading(false)); }, [load]);

  async function handleArchive() {
    if (!habit) return;
    Alert.alert(
      'Archive Habit',
      'Hidden from your active list but all logs are kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            await supabase.from('habits')
              .update({ archived_at: new Date().toISOString() })
              .eq('id', habit.id);
            router.back();
          },
        },
      ]
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: C.bg }]} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color={C.orange} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!habit) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: C.bg }]} edges={['top']}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={C.textPrimary} />
        </Pressable>
        <View style={styles.center}>
          <Text style={{ color: C.textMuted }}>Habit not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const today = isoDate(0);
  const streak = computeStreak(logs, habit);
  const longest = longestStreak(logs, habit);
  const totalDone = logs.length;
  const todayDone = logs.some(l => l.local_date === today);

  // Completion rate over last 30 days
  const last30 = Array.from({ length: 30 }, (_, i) => isoDate(-i));
  const loggedDates = new Set(logs.map(l => l.local_date));
  const scheduledDays = last30.filter(d => {
    const dow = new Date(d + 'T12:00:00').getDay();
    return habit.schedule_type === 'daily' || (habit.weekdays ?? []).includes(dow);
  });
  const completionRate = scheduledDays.length > 0
    ? loggedDates.size / scheduledDays.length
    : 0;

  const grid = buildGrid(logs, habit);
  const recentLogs = logs.slice(0, 10);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: C.bg }]} edges={['top']}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={C.textPrimary} />
        </Pressable>
        <Text style={[styles.topTitle, { color: C.textPrimary }]} numberOfLines={1}>{habit.title}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}
            tintColor={C.orange}
          />
        }
      >
        {/* Hero */}
        <View style={styles.hero}>
          <View style={[styles.heroIcon, { backgroundColor: (habit.color || C.orange) + '22' }]}>
            <Ionicons name={(habit.icon as any) || 'star-outline'} size={32} color={habit.color || C.orange} />
          </View>
          <View style={styles.heroText}>
            <Text style={[styles.heroTitle, { color: C.textPrimary }]}>{habit.title}</Text>
            <Text style={[styles.heroMeta, { color: C.textSecondary }]}>
              {habit.schedule_type === 'daily' ? 'Every day' : 'Specific days'} · target {habit.target_per_day}×
            </Text>
            <Text style={[styles.heroSince, { color: C.textMuted }]}>
              Since {new Date(habit.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </Text>
          </View>
        </View>

        {/* Log today button — only if not done */}
        {!todayDone && (
          <LogButton habit={habit} onLogged={load} />
        )}
        {todayDone && (
          <View style={[styles.doneBanner, { backgroundColor: C.success + '18', borderColor: C.success + '44' }]}>
            <Ionicons name="checkmark-circle" size={18} color={C.success} />
            <Text style={[styles.doneBannerText, { color: C.success }]}>Logged today!</Text>
          </View>
        )}

        {/* Stats */}
        <View style={styles.statRow}>
          <StatPill icon="flame" label="Current streak" value={`${streak}d`} color={C.orange} />
          <StatPill icon="trophy" label="Longest streak" value={`${longest}d`} color="#F59E0B" />
        </View>
        <View style={styles.statRow}>
          <StatPill icon="checkmark-circle" label="Total done" value={`${totalDone}`} color={C.success} />
          <StatPill icon="analytics-outline" label="30-day rate" value={`${Math.round(completionRate * 100)}%`} color="#8B5CF6" />
        </View>

        {/* 12-week grid */}
        <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.surfaceBorder }]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: C.textPrimary }]}>12-Week Grid</Text>
            <View style={styles.legend}>
              <View style={[styles.legendDot, { backgroundColor: C.orange }]} />
              <Text style={[styles.legendLabel, { color: C.textMuted }]}>Done</Text>
              <View style={[styles.legendDot, { backgroundColor: C.error + '44' }]} />
              <Text style={[styles.legendLabel, { color: C.textMuted }]}>Missed</Text>
            </View>
          </View>
          <StreakGrid weeks={grid} />
        </View>

        {/* Recent logs */}
        <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.surfaceBorder }]}>
          <Text style={[styles.cardTitle, { color: C.textPrimary }]}>Recent Activity</Text>
          {recentLogs.length === 0 ? (
            <Text style={[styles.emptyText, { color: C.textMuted }]}>No logs yet — start building your streak!</Text>
          ) : (
            recentLogs.map((log) => (
              <View key={log.id} style={styles.logRow}>
                <View style={[styles.logDot, { backgroundColor: C.orange + '22' }]}>
                  <Ionicons name="checkmark" size={14} color={C.orange} />
                </View>
                <Text style={[styles.logDate, { color: C.textSecondary }]}>
                  {new Date(log.local_date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </Text>
                <Text style={[styles.logCount, { color: C.textMuted }]}>{log.count}× done</Text>
              </View>
            ))
          )}
        </View>

        {/* Archive */}
        <TouchableOpacity
          style={[styles.archiveBtn, { backgroundColor: C.surface, borderColor: C.surfaceBorder }]}
          onPress={handleArchive}
          activeOpacity={0.85}
        >
          <Ionicons name="archive-outline" size={18} color={C.textMuted} />
          <Text style={[styles.archiveText, { color: C.textMuted }]}>Archive Habit</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm, paddingVertical: Spacing.sm, gap: Spacing.sm },
  backBtn: { width: 36, height: 36, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  topTitle: { flex: 1, fontSize: Typography.base, fontWeight: '700' },
  scroll: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, gap: Spacing.base },
  hero: { flexDirection: 'row', alignItems: 'center', gap: Spacing.base },
  heroIcon: { width: 64, height: 64, borderRadius: Radius.xl, alignItems: 'center', justifyContent: 'center' },
  heroText: { flex: 1, gap: 3 },
  heroTitle: { fontSize: Typography.xl, fontWeight: '700' },
  heroMeta: { fontSize: Typography.sm },
  heroSince: { fontSize: Typography.xs },
  doneBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.full, height: 48,
    borderWidth: 1,
  },
  doneBannerText: { fontSize: Typography.base, fontWeight: '600' },
  statRow: { flexDirection: 'row', gap: Spacing.sm },
  card: {
    borderRadius: Radius.xl, padding: Spacing.base,
    gap: Spacing.md, borderWidth: 1, ...Shadow.card,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: Typography.base, fontWeight: '600' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  legendDot: { width: 10, height: 10, borderRadius: 2 },
  legendLabel: { fontSize: Typography.xs },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xs },
  logDot: { width: 24, height: 24, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  logDate: { flex: 1, fontSize: Typography.sm },
  logCount: { fontSize: Typography.xs },
  emptyText: { fontSize: Typography.sm, fontStyle: 'italic' },
  archiveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: Spacing.sm, height: 48, borderRadius: Radius.full,
    borderWidth: 1,
  },
  archiveText: { fontSize: Typography.sm, fontWeight: '500' },
});
