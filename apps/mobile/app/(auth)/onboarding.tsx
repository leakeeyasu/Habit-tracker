import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../constants/theme';
import { useTheme } from '../../lib/ThemeContext';

const { width: SW } = Dimensions.get('window');

// ─── Preview cards ────────────────────────────────────────────────────────────

const PREVIEW_CARDS = [
  { label: 'Morning Run', value: '12', unit: 'day streak', color: '#F97316', icon: 'walk-outline' },
  { label: 'Drink Water', value: '8', unit: 'glasses', color: '#3B82F6', icon: 'water-outline' },
  { label: 'Read 30 min', value: '5', unit: 'day streak', color: '#8B5CF6', icon: 'book-outline' },
];

// ─── AI suggestion chips ──────────────────────────────────────────────────────

const AI_SUGGESTIONS = [
  { icon: 'sparkles-outline', text: 'What should I prioritize today?' },
  { icon: 'bulb-outline',     text: 'How can I build better habits?' },
  { icon: 'moon-outline',     text: 'How is my sleep improving?' },
  { icon: 'trending-up-outline', text: "How's my streak looking?" },
];

// ─── Components ───────────────────────────────────────────────────────────────

function HabitPreviewCard({
  label, value, unit, color, icon, rotate,
}: {
  label: string; value: string; unit: string;
  color: string; icon: string; rotate: string;
}) {
  const { colors: Colors } = useTheme();
  return (
    <View style={[card.wrap, { transform: [{ rotate }], borderTopColor: color, borderTopWidth: 2 }, { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder }]}>
      <View style={[card.iconBox, { backgroundColor: color + '22' }]}>
        <Ionicons name={icon as any} size={18} color={color} />
      </View>
      <Text style={[card.value, { color: Colors.textPrimary }]}>{value}</Text>
      <Text style={[card.unit, { color: Colors.textSecondary }]}>{unit}</Text>
      <Text style={[card.label, { color: Colors.textMuted }]} numberOfLines={2}>{label}</Text>
    </View>
  );
}

const CARD_W = (SW - Spacing.base * 2 - Spacing.md * 2) / 3;

const card = StyleSheet.create({
  wrap: {
    width: CARD_W,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    ...Shadow.card,
  },
  iconBox: {
    width: 32, height: 32, borderRadius: Radius.sm,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  value: { color: Colors.textPrimary, fontSize: Typography.xl, fontWeight: '700' },
  unit: { color: Colors.textSecondary, fontSize: Typography.xs },
  label: { color: Colors.textMuted, fontSize: Typography.xs, lineHeight: 15, marginTop: 2 },
});

function AISuggestionChip({ icon, text }: { icon: string; text: string }) {
  const { colors: Colors } = useTheme();
  return (
    <View style={[chip.wrap, { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder }]}>
      <Ionicons name={icon as any} size={13} color={Colors.orange} />
      <Text style={[chip.text, { color: Colors.textSecondary }]}>{text}</Text>
    </View>
  );
}

const chip = StyleSheet.create({
  wrap: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surface, borderRadius: Radius.full,
    paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md,
    alignSelf: 'flex-start', borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  text: { color: Colors.textSecondary, fontSize: Typography.sm },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function OnboardingScreen() {
  const { colors: Colors } = useTheme();

  // Theme color overrides layered on top of the static StyleSheet
  const t = {
    root: { backgroundColor: Colors.bg },
    tryLabel: { color: Colors.textSecondary },
    heroTitle: { color: Colors.textPrimary },
    heroAccent: { color: Colors.orange },
    heroSubtitle: { color: Colors.textSecondary },
    heroBold: { color: Colors.textPrimary },
    primaryBtn: { backgroundColor: Colors.orange },
    primaryBtnText: { color: Colors.white },
    secondaryBtnText: { color: Colors.textMuted },
    secondaryBtnAccent: { color: Colors.orange },
  };

  return (
    <View style={[styles.root, t.root]}>
      <SafeAreaView style={styles.safe} edges={['top']}>

        {/* Preview cards */}
        <View style={styles.cardsRow}>
          {PREVIEW_CARDS.map((c, i) => (
            <HabitPreviewCard
              key={c.label}
              {...c}
              rotate={i === 0 ? '-5deg' : i === 1 ? '0deg' : '5deg'}
            />
          ))}
        </View>

        {/* AI chips */}
        <View style={styles.chipsContainer}>
          <Text style={[styles.tryLabel, t.tryLabel]}>Try Asking</Text>
          {AI_SUGGESTIONS.map((s) => (
            <AISuggestionChip key={s.text} {...s} />
          ))}
        </View>
      </SafeAreaView>

      {/* Bottom hero + CTAs */}
      <View style={styles.heroSection}>
        <Text style={[styles.heroTitle, t.heroTitle]}>
          {'Build Better Habits. Small\nactions. '}
          <Text style={[styles.heroAccent, t.heroAccent]}>Real progress.</Text>
        </Text>
        <Text style={[styles.heroSubtitle, t.heroSubtitle]}>
          {'Small steps every day. '}
          <Text style={[styles.heroBold, t.heroBold]}>Big results</Text>
          {' over time.'}
        </Text>

        {/* Primary CTA — sign up */}
        <TouchableOpacity
          style={[styles.primaryBtn, t.primaryBtn]}
          onPress={() => router.push('/(auth)/sign-up')}
          activeOpacity={0.85}
        >
          <Text style={[styles.primaryBtnText, t.primaryBtnText]}>Start My Journey</Text>
        </TouchableOpacity>

        {/* Secondary — sign in */}
        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => router.push('/(auth)/sign-in')}
          activeOpacity={0.85}
        >
          <Text style={[styles.secondaryBtnText, t.secondaryBtnText]}>
            Already have an account?{' '}
            <Text style={[styles.secondaryBtnAccent, t.secondaryBtnAccent]}>Sign in</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  safe: { flex: 1, paddingHorizontal: Spacing.base },

  // Cards
  cardsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    marginTop: Spacing.xl,
    gap: Spacing.md,
  },

  // Chips
  chipsContainer: {
    marginTop: Spacing['2xl'],
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  tryLabel: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },

  // Hero
  heroSection: {
    paddingHorizontal: Spacing['2xl'],
    paddingBottom: Spacing['3xl'],
    gap: Spacing.base,
  },
  heroTitle: {
    color: Colors.textPrimary,
    fontSize: Typography['2xl'],
    fontWeight: '700',
    lineHeight: 36,
  },
  heroAccent: { color: Colors.orange },
  heroSubtitle: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    lineHeight: 20,
  },
  heroBold: { color: Colors.textPrimary, fontWeight: '600' },

  // Buttons
  primaryBtn: {
    backgroundColor: Colors.orange,
    borderRadius: Radius.full,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    ...Shadow.card,
  },
  primaryBtnText: {
    color: Colors.white,
    fontSize: Typography.base,
    fontWeight: '700',
  },
  secondaryBtn: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  secondaryBtnText: {
    color: Colors.textMuted,
    fontSize: Typography.sm,
  },
  secondaryBtnAccent: {
    color: Colors.orange,
    fontWeight: '600',
  },
});
