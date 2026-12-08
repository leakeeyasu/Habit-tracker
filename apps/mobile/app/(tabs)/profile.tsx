import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Switch,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../constants/theme';
import { signOut } from '../../lib/supabase';
import { useUser } from '../../lib/UserContext';
import { useTheme } from '../../lib/ThemeContext';
import {
  requestPermission,
  scheduleStreakReminder,
  scheduleHabitReminders,
  scheduleTaskAlerts,
  cancelAllNotifications,
} from '../../lib/notifications';
import { supabase } from '../../lib/supabase';

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionHeader({ title }: { title: string }) {
  return <Text style={sh.label}>{title}</Text>;
}
const sh = StyleSheet.create({
  label: {
    color: Colors.textMuted,
    fontSize: Typography.xs,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.xs,
    marginTop: Spacing.base,
  },
});

function SettingRow({
  icon,
  iconColor,
  label,
  value,
  onPress,
  right,
}: {
  icon: string;
  iconColor: string;
  label: string;
  value?: string;
  onPress?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <Pressable
      style={({ pressed }) => [sr.wrap, pressed && { opacity: 0.7 }]}
      onPress={onPress}
    >
      <View style={[sr.iconBox, { backgroundColor: iconColor + '22' }]}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <Text style={sr.label}>{label}</Text>
      <View style={sr.right}>
        {value ? <Text style={sr.value}>{value}</Text> : null}
        {right ?? (
          onPress ? <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} /> : null
        )}
      </View>
    </Pressable>
  );
}

const sr = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1, color: Colors.textPrimary, fontSize: Typography.base },
  right: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  value: { color: Colors.textSecondary, fontSize: Typography.sm },
});

// ─── Plan badge ───────────────────────────────────────────────────────────────

function PlanBadge({ plan }: { plan: 'free' | 'pro' }) {
  const isPro = plan === 'pro';
  return (
    <View style={[pb.badge, isPro && pb.badgePro]}>
      {isPro && <Ionicons name="star" size={11} color={Colors.orange} />}
      <Text style={[pb.text, isPro && pb.textPro]}>{isPro ? 'Pro' : 'Free'}</Text>
    </View>
  );
}
const pb = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  badgePro: {
    backgroundColor: Colors.orange + '22',
    borderColor: Colors.orange + '55',
  },
  text: { color: Colors.textSecondary, fontSize: Typography.xs, fontWeight: '600' },
  textPro: { color: Colors.orange },
});

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, loading } = useUser();
  const { colors: C, isDark, toggle: toggleTheme } = useTheme();
  const [notifHabits, setNotifHabits] = useState(true);
  const [notifTasks, setNotifTasks] = useState(true);
  const [notifStreak, setNotifStreak] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // ── Load habit + task data for scheduling ──────────────────────────────────
  const rescheduleHabits = useCallback(async (enabled: boolean) => {
    if (!enabled) {
      // Cancel only habit reminders by rescheduling with empty list
      await scheduleHabitReminders([]);
      return;
    }
    const granted = await requestPermission();
    if (!granted) { setNotifHabits(false); return; }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const { data } = await supabase
      .from('habits')
      .select('id,title,schedule_type,weekdays,reminder_times')
      .eq('user_id', session.user.id)
      .is('archived_at', null)
      .eq('kind', 'habit');
    if (data) await scheduleHabitReminders(data as any);
  }, []);

  const rescheduleTasks = useCallback(async (enabled: boolean) => {
    if (!enabled) {
      await scheduleTaskAlerts([]);
      return;
    }
    const granted = await requestPermission();
    if (!granted) { setNotifTasks(false); return; }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const { data } = await supabase
      .from('habits')
      .select('id,title,due_date')
      .eq('user_id', session.user.id)
      .is('archived_at', null)
      .eq('kind', 'task');
    if (data) await scheduleTaskAlerts(data as any);
  }, []);

  async function handleStreakToggle(val: boolean) {
    setNotifStreak(val);
    if (val) {
      const granted = await requestPermission();
      if (!granted) { setNotifStreak(false); return; }
    }
    await scheduleStreakReminder(val);
  }

  async function handleHabitToggle(val: boolean) {
    setNotifHabits(val);
    await rescheduleHabits(val);
  }

  async function handleTaskToggle(val: boolean) {
    setNotifTasks(val);
    await rescheduleTasks(val);
  }

  async function handleSignOut() {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          try { await signOut(); } finally { setSigningOut(false); }
        },
      },
    ]);
  }

  if (loading || !user) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: C.bg }]} edges={['top']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={C.orange} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const plan = user.plan;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: C.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar + name */}
        <View style={styles.hero}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={36} color={Colors.textSecondary} />
            </View>
          </View>
          <View style={styles.heroName}>
            <Text style={styles.name}>{user.displayName}</Text>
            <Text style={styles.email}>{user.email}</Text>
          </View>
          <PlanBadge plan={plan} />
        </View>

        {/* Level card */}
        <View style={styles.levelCard}>
          <View style={styles.levelRow}>
            <View style={styles.levelIcon}>
              <Ionicons name="star" size={22} color="#8B5CF6" />
            </View>
            <View style={styles.levelInfo}>
              <Text style={styles.levelTitle}>Level {user.level}</Text>
              <Text style={styles.levelSub}>
                {user.totalXp.toLocaleString()} / {user.xpForNextLevel.toLocaleString()} XP
              </Text>
            </View>
            <Text style={styles.levelNum}>{user.level}</Text>
          </View>
          <View style={styles.xpBg}>
            <View style={[styles.xpFill, { width: `${user.xpProgress * 100}%` }]} />
          </View>
          <Text style={styles.xpHint}>
            {(user.xpForNextLevel - user.totalXp).toLocaleString()} XP to Level {user.level + 1}
          </Text>
        </View>

        {/* Upgrade banner (free only) */}
        {plan === 'free' && (
          <TouchableOpacity
            style={styles.upgradeBanner}
            onPress={() => router.push('/billing')}
            activeOpacity={0.85}
          >
            <View style={styles.upgradeLeft}>
              <Ionicons name="star" size={20} color={Colors.orange} />
              <View>
                <Text style={styles.upgradeTitle}>Upgrade to Pro</Text>
                <Text style={styles.upgradeSub}>
                  Unlimited habits · custom palettes · Pro badge
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.orange} />
          </TouchableOpacity>
        )}

        {/* Account */}
        <SectionHeader title="Account" />
        <View style={styles.section}>
          <SettingRow
            icon="person-outline"
            iconColor="#6366F1"
            label="Edit Profile"
            onPress={() => {}}
          />
          <SettingRow
            icon="shield-checkmark-outline"
            iconColor="#22C55E"
            label="Plan"
            value={plan === 'pro' ? 'Pro' : 'Free'}
            onPress={() => router.push('/billing')}
          />
          <SettingRow
            icon="time-outline"
            iconColor="#3B82F6"
            label="Timezone"
            value="UTC+5:30"
            onPress={() => {}}
          />
        </View>

        {/* Notifications */}
        <SectionHeader title="Notifications" />
        <View style={styles.section}>
          <SettingRow
            icon="notifications-outline"
            iconColor={Colors.orange}
            label="Habit Reminders"
            right={
              <Switch
                value={notifHabits}
                onValueChange={handleHabitToggle}
                trackColor={{ false: Colors.surfaceBorder, true: Colors.orange + '88' }}
                thumbColor={notifHabits ? Colors.orange : Colors.textMuted}
              />
            }
          />
          <SettingRow
            icon="checkbox-outline"
            iconColor="#F59E0B"
            label="Task Due Alerts"
            right={
              <Switch
                value={notifTasks}
                onValueChange={handleTaskToggle}
                trackColor={{ false: Colors.surfaceBorder, true: Colors.orange + '88' }}
                thumbColor={notifTasks ? Colors.orange : Colors.textMuted}
              />
            }
          />
          <SettingRow
            icon="flame-outline"
            iconColor="#EF4444"
            label="Streak Reminders"
            right={
              <Switch
                value={notifStreak}
                onValueChange={handleStreakToggle}
                trackColor={{ false: Colors.surfaceBorder, true: Colors.orange + '88' }}
                thumbColor={notifStreak ? Colors.orange : Colors.textMuted}
              />
            }
          />
        </View>

        {/* Appearance */}
        <SectionHeader title="Appearance" />
        <View style={styles.section}>
          <SettingRow
            icon="color-palette-outline"
            iconColor="#8B5CF6"
            label="Theme"
            value={isDark ? 'Dark' : 'Light'}
            onPress={toggleTheme}
            right={
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ false: Colors.surfaceBorder, true: '#8B5CF688' }}
                thumbColor={isDark ? '#8B5CF6' : Colors.textMuted}
              />
            }
          />
          <SettingRow
            icon="grid-outline"
            iconColor="#06B6D4"
            label="Heatmap Palette"
            value={plan === 'pro' ? 'Custom' : 'Default (Pro)'}
            onPress={() => plan === 'pro' ? {} : router.push('/billing')}
          />
        </View>

        {/* Data */}
        <SectionHeader title="Data" />
        <View style={styles.section}>
          <SettingRow
            icon="download-outline"
            iconColor="#10B981"
            label="Export Data"
            onPress={() => {}}
          />
          <SettingRow
            icon="trash-outline"
            iconColor={Colors.error}
            label="Delete Account"
            onPress={() =>
              Alert.alert(
                'Delete Account',
                'This permanently deletes all your data. Are you sure?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => {} },
                ]
              )
            }
          />
        </View>

        {/* Sign out */}
        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={handleSignOut}
          activeOpacity={0.85}
          disabled={signingOut}
        >
          <Ionicons name="log-out-outline" size={18} color={Colors.error} />
          <Text style={styles.signOutText}>{signingOut ? 'Signing out…' : 'Sign Out'}</Text>
        </TouchableOpacity>

        <Text style={styles.version}>HabitTracker v1.0.0</Text>
        <View style={{ height: Spacing['3xl'] }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  scroll: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm },

  // Hero
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.base,
  },
  avatarRing: {
    width: 68,
    height: 68,
    borderRadius: Radius.full,
    padding: 3,
    borderWidth: 2,
    borderColor: Colors.orange + '66',
  },
  avatar: {
    flex: 1,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroName: { flex: 1 },
  name: { color: Colors.textPrimary, fontSize: Typography.md, fontWeight: '700' },
  email: { color: Colors.textSecondary, fontSize: Typography.xs, marginTop: 2 },

  // Level card
  levelCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    marginBottom: Spacing.sm,
    ...Shadow.card,
  },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  levelIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: '#8B5CF6' + '22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelInfo: { flex: 1 },
  levelTitle: { color: Colors.textPrimary, fontSize: Typography.base, fontWeight: '700' },
  levelSub: { color: Colors.textSecondary, fontSize: Typography.xs, marginTop: 2 },
  levelNum: { color: '#8B5CF6', fontSize: Typography['2xl'], fontWeight: '800' },
  xpBg: {
    height: 6,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    backgroundColor: '#8B5CF6',
    borderRadius: Radius.full,
  },
  xpHint: { color: Colors.textMuted, fontSize: Typography.xs, textAlign: 'right' },

  // Upgrade banner
  upgradeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.orange + '15',
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.orange + '44',
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  upgradeLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  upgradeTitle: { color: Colors.orange, fontSize: Typography.base, fontWeight: '700' },
  upgradeSub: { color: Colors.textSecondary, fontSize: Typography.xs, marginTop: 2 },

  // Settings sections
  section: { gap: Spacing.xs },

  // Sign out
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.error + '15',
    borderRadius: Radius.full,
    height: 50,
    borderWidth: 1,
    borderColor: Colors.error + '33',
    marginTop: Spacing.base,
  },
  signOutText: { color: Colors.error, fontSize: Typography.base, fontWeight: '600' },

  version: {
    color: Colors.textMuted,
    fontSize: Typography.xs,
    textAlign: 'center',
    marginTop: Spacing.xl,
  },
});
