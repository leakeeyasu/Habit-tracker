import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../constants/theme';
import { useTheme } from '../../lib/ThemeContext';
import { supabase } from '../../lib/supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Habit {
  id: string;
  title: string;
  color: string;
  icon: string;
  kind: 'habit' | 'task';
  schedule_type: 'daily' | 'weekdays';
  target_per_day: number;
  archived_at: string | null;
}

interface HabitLog {
  habit_id: string;
  local_date: string;
  count: number;
}

// ─── Habit row ────────────────────────────────────────────────────────────────

function HabitRow({
  habit,
  todayCount,
  onPress,
}: {
  habit: Habit;
  todayCount: number;
  onPress: () => void;
}) {
  const { colors: Colors } = useTheme();
  const done = todayCount >= habit.target_per_day;

  return (
    <Pressable
      style={({ pressed }) => [row.wrap, pressed && { opacity: 0.75 }, { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder }]}
      onPress={onPress}
    >
      <View style={[row.iconBox, { backgroundColor: habit.color + '22' }]}>
        <Ionicons name={habit.icon as any} size={20} color={habit.color} />
      </View>
      <View style={row.info}>
        <Text style={[row.title, { color: Colors.textPrimary }]}>{habit.title}</Text>
        <Text style={[row.meta, { color: Colors.textSecondary }]}>
          {habit.schedule_type === 'daily' ? 'Daily' : 'Specific days'} · target {habit.target_per_day}×
        </Text>
      </View>
      <View style={[row.badge, done && row.badgeDone]}>
        <Ionicons
          name={done ? 'checkmark-circle' : 'ellipse-outline'}
          size={22}
          color={done ? Colors.success : Colors.textMuted}
        />
      </View>
    </Pressable>
  );
}

const row = StyleSheet.create({
  wrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, gap: Spacing.md,
    borderWidth: 1, borderColor: Colors.surfaceBorder,
    ...Shadow.card,
  },
  iconBox: {
    width: 42, height: 42, borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  info: { flex: 1, gap: 3 },
  title: { color: Colors.textPrimary, fontSize: Typography.base, fontWeight: '600' },
  meta: { color: Colors.textSecondary, fontSize: Typography.xs },
  badge: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  badgeDone: {},
});

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function HabitsScreen() {
  const { colors: Colors } = useTheme();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [todayLogs, setTodayLogs] = useState<HabitLog[]>([]);
  const [plan, setPlan] = useState<'free' | 'pro'>('free');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  const today = new Date().toISOString().slice(0, 10);

  // Theme color overrides layered on top of the static StyleSheet
  const t = {
    root: { backgroundColor: Colors.bg },
    title: { color: Colors.textPrimary },
    subtitle: { color: Colors.textSecondary },
    emptyTitle: { color: Colors.textPrimary },
    emptySub: { color: Colors.textSecondary },
    limitBanner: { backgroundColor: Colors.orange + '15', borderColor: Colors.orange + '33' },
    limitText: { color: Colors.textSecondary },
    limitCta: { color: Colors.orange },
    addBtnDisabled: { backgroundColor: Colors.textMuted },
  };

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const uid = session.user.id;

    const [habitsRes, logsRes, subRes] = await Promise.all([
      supabase
        .from('habits')
        .select('*')
        .eq('user_id', uid)
        .is('archived_at', null)
        .order('created_at', { ascending: true }),
      supabase
        .from('habit_logs')
        .select('habit_id, local_date, count')
        .eq('user_id', uid)
        .eq('local_date', today),
      supabase
        .from('subscriptions')
        .select('plan')
        .eq('user_id', uid)
        .single(),
    ]);

    if (habitsRes.data) setHabits(habitsRes.data as Habit[]);
    if (logsRes.data) setTodayLogs(logsRes.data as HabitLog[]);
    if (subRes.data) setPlan(subRes.data.plan ?? 'free');
  }, [today]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function todayCountFor(habitId: string) {
    return todayLogs
      .filter((l) => l.habit_id === habitId)
      .reduce((sum, l) => sum + l.count, 0);
  }

  const freeLimit = plan === 'free' && habits.filter(h => h.kind === 'habit').length >= 3;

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
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, t.title]}>My Habits</Text>
          <Text style={[styles.subtitle, t.subtitle]}>
            {habits.length} active · {plan === 'pro' ? 'Pro' : 'Free plan'}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.addBtn, freeLimit && [styles.addBtnDisabled, t.addBtnDisabled]]}
          onPress={() => {
            if (freeLimit) {
              Alert.alert(
                'Free Plan Limit',
                'You have 3 active habits. Upgrade to Pro for unlimited habits.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Upgrade', onPress: () => router.push('/billing') },
                ]
              );
            } else {
              router.push('/habit/create');
            }
          }}
          activeOpacity={0.8}
        >
          <Ionicons name={freeLimit ? 'lock-closed' : 'add'} size={22} color={Colors.white} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.orange}
          />
        }
      >
        {habits.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="leaf-outline" size={48} color={Colors.textMuted} />
            <Text style={[styles.emptyTitle, t.emptyTitle]}>No habits yet</Text>
            <Text style={[styles.emptySub, t.emptySub]}>Tap + to create your first habit</Text>
          </View>
        ) : (
          habits.map((h) => (
            <HabitRow
              key={h.id}
              habit={h}
              todayCount={todayCountFor(h.id)}
              onPress={() => router.push(`/habit/${h.id}` as any)}
            />
          ))
        )}

        {freeLimit && (
          <TouchableOpacity
            style={[styles.limitBanner, t.limitBanner]}
            onPress={() => router.push('/billing')}
            activeOpacity={0.85}
          >
            <Ionicons name="star-outline" size={16} color={Colors.orange} />
            <Text style={[styles.limitText, t.limitText]}>
              3/3 habit slots used.{' '}
              <Text style={[styles.limitCta, t.limitCta]}>Upgrade to Pro</Text> for unlimited.
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm, marginBottom: Spacing.base,
  },
  title: { color: Colors.textPrimary, fontSize: Typography['2xl'], fontWeight: '700' },
  subtitle: { color: Colors.textSecondary, fontSize: Typography.sm, marginTop: 2 },
  addBtn: {
    width: 42, height: 42, borderRadius: Radius.full,
    backgroundColor: Colors.orange, alignItems: 'center',
    justifyContent: 'center', marginTop: 2, ...Shadow.card,
  },
  addBtnDisabled: { backgroundColor: Colors.textMuted },
  list: { paddingHorizontal: Spacing.base, gap: Spacing.sm },
  empty: {
    alignItems: 'center', paddingTop: Spacing['4xl'],
    gap: Spacing.md,
  },
  emptyTitle: { color: Colors.textPrimary, fontSize: Typography.lg, fontWeight: '700' },
  emptySub: { color: Colors.textSecondary, fontSize: Typography.sm },
  limitBanner: {
    flexDirection: 'row', alignItems: 'flex-start',
    gap: Spacing.sm, backgroundColor: Colors.orange + '15',
    borderRadius: Radius.lg, padding: Spacing.md,
    borderWidth: 1, borderColor: Colors.orange + '33',
    marginTop: Spacing.sm,
  },
  limitText: { color: Colors.textSecondary, fontSize: Typography.sm, flex: 1, lineHeight: 20 },
  limitCta: { color: Colors.orange, fontWeight: '600' },
});
