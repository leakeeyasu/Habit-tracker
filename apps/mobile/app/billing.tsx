/**
 * /billing  — Plan status screen for mobile.
 * Shows current plan, feature comparison table, and a prompt to upgrade
 * on the web dashboard (no in-app purchase — see plan.md §3 billing flow).
 */
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, Typography, Radius, Spacing, Shadow } from '../constants/theme';
import { useTheme } from '../lib/ThemeContext';

// ─── Feature comparison ───────────────────────────────────────────────────────

const FEATURES: Array<{ label: string; free: string | boolean; pro: string | boolean }> = [
  { label: 'Active habits', free: '3', pro: 'Unlimited' },
  { label: 'Daily check-ins', free: true, pro: true },
  { label: 'Streaks & XP', free: true, pro: true },
  { label: '52-week heatmap', free: true, pro: true },
  { label: 'Badges', free: true, pro: true },
  { label: 'Heatmap palettes', free: false, pro: true },
  { label: 'Pro badge', free: false, pro: true },
  { label: 'Priority support', free: false, pro: true },
];

function FeatureRow({
  label,
  free,
  pro,
}: {
  label: string;
  free: string | boolean;
  pro: string | boolean;
}) {
  const { colors: C } = useTheme();

  function Cell({ val }: { val: string | boolean }) {
    if (typeof val === 'boolean') {
      return (
        <View style={fr.cell}>
          <Ionicons
            name={val ? 'checkmark-circle' : 'close-circle'}
            size={18}
            color={val ? C.success : C.textMuted}
          />
        </View>
      );
    }
    return (
      <View style={fr.cell}>
        <Text style={[fr.cellText, { color: C.textPrimary }]}>{val}</Text>
      </View>
    );
  }

  return (
    <View style={[fr.row, { borderBottomColor: C.surfaceBorder }]}>
      <Text style={[fr.label, { color: C.textSecondary }]}>{label}</Text>
      <Cell val={free} />
      <Cell val={pro} />
    </View>
  );
}

const fr = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  label: { flex: 1, fontSize: Typography.sm },
  cell: { width: 72, alignItems: 'center' },
  cellText: { fontSize: Typography.sm, fontWeight: '600' },
});

// ─── Plan card ────────────────────────────────────────────────────────────────

function PlanCard({
  name,
  price,
  period,
  highlight,
  features,
  ctaLabel,
  onCta,
  current,
}: {
  name: string;
  price: string;
  period: string;
  highlight: boolean;
  features: string[];
  ctaLabel: string;
  onCta: () => void;
  current: boolean;
}) {
  const { colors: C } = useTheme();

  return (
    <View
      style={[
        pc.card,
        { backgroundColor: C.surface, borderColor: C.surfaceBorder },
        highlight && { borderColor: C.orange + '66', backgroundColor: C.orange + '0A' },
      ]}
    >
      {highlight && (
        <View style={[pc.popularBadge, { backgroundColor: C.orange + '22' }]}>
          <Ionicons name="star" size={11} color={C.orange} />
          <Text style={[pc.popularText, { color: C.orange }]}>Most Popular</Text>
        </View>
      )}
      <Text style={[pc.name, { color: C.textPrimary }]}>{name}</Text>
      <View style={pc.priceRow}>
        <Text style={[pc.price, { color: C.textPrimary }]}>{price}</Text>
        <Text style={[pc.period, { color: C.textSecondary }]}>{period}</Text>
      </View>
      {features.map((f) => (
        <View key={f} style={pc.featureRow}>
          <Ionicons name="checkmark-circle" size={15} color={C.success} />
          <Text style={[pc.featureText, { color: C.textSecondary }]}>{f}</Text>
        </View>
      ))}
      <TouchableOpacity
        style={[
          pc.cta,
          highlight
            ? { backgroundColor: C.orange }
            : { backgroundColor: C.surface, borderWidth: 1, borderColor: C.surfaceBorder },
          current && { backgroundColor: C.surfaceAlt, borderWidth: 1, borderColor: C.surfaceBorder },
        ]}
        onPress={onCta}
        disabled={current}
        activeOpacity={0.85}
      >
        <Text style={[
          pc.ctaText,
          !highlight && { color: C.textPrimary },
          highlight && { color: C.white },
          current && { color: C.textMuted },
        ]}>
          {current ? 'Current Plan' : ctaLabel}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const pc = StyleSheet.create({
  card: {
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    borderWidth: 1,
    flex: 1,
    ...Shadow.card,
  },
  popularBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
    marginBottom: Spacing.xs,
  },
  popularText: { fontSize: 10, fontWeight: '700' },
  name: { fontSize: Typography.base, fontWeight: '700' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  price: { fontSize: Typography['2xl'], fontWeight: '800' },
  period: { fontSize: Typography.xs },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  featureText: { fontSize: Typography.xs, flex: 1 },
  cta: {
    borderRadius: Radius.full,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  ctaText: { fontSize: Typography.sm, fontWeight: '700' },
});

// ─── Main screen ─────────────────────────────────────────────────────────────

const WEB_DASHBOARD_URL = 'https://habittracker.app/billing'; // replace with real URL

export default function BillingScreen() {
  const { colors: C } = useTheme();
  const plan: 'free' | 'pro' = 'free'; // replace with store subscription

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: C.bg }]} edges={['top']}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={C.textPrimary} />
        </Pressable>
        <Text style={[styles.topTitle, { color: C.textPrimary }]}>Plans & Billing</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={[styles.heroCard, { backgroundColor: C.surface, borderColor: C.orange + '33' }]}>
          <Ionicons name="star" size={32} color={C.orange} />
          <Text style={[styles.heroTitle, { color: C.textPrimary }]}>Upgrade to Pro</Text>
          <Text style={[styles.heroSub, { color: C.textSecondary }]}>
            Unlock unlimited habits, custom heatmap palettes, and your Pro badge.
          </Text>
        </View>

        {/* Plan cards */}
        <View style={styles.planRow}>
          <PlanCard
            name="Free"
            price="$0"
            period="forever"
            highlight={false}
            current={plan === 'free'}
            ctaLabel="Get Started"
            onCta={() => {}}
            features={['3 active habits', 'Streaks & XP', 'Heatmap', 'Badges']}
          />
          <PlanCard
            name="Pro"
            price="$4.99"
            period="/month"
            highlight
            current={plan === 'pro'}
            ctaLabel="Upgrade"
            onCta={() => Linking.openURL(WEB_DASHBOARD_URL)}
            features={[
              'Unlimited habits',
              'Custom palettes',
              'Pro badge',
              'Priority support',
            ]}
          />
        </View>

        {/* Web-only note */}
        <View style={[styles.webNote, { backgroundColor: C.surface, borderColor: C.surfaceBorder }]}>
          <Ionicons name="information-circle-outline" size={16} color={C.textMuted} />
          <Text style={[styles.webNoteText, { color: C.textMuted }]}>
            Billing is managed on the web dashboard. Tap Upgrade to open it in your browser.
          </Text>
        </View>

        {/* Feature table */}
        <View style={[styles.tableCard, { backgroundColor: C.surface, borderColor: C.surfaceBorder }]}>
          <Text style={[styles.tableTitle, { color: C.textPrimary }]}>Full Comparison</Text>
          <View style={[styles.tableHeader, { borderBottomColor: C.surfaceBorder }]}>
            <Text style={[styles.tableCol, { flex: 1, color: C.textSecondary }]}>Feature</Text>
            <Text style={[styles.tableCol, { color: C.textSecondary }]}>Free</Text>
            <Text style={[styles.tableCol, { color: C.orange }]}>Pro</Text>
          </View>
          {FEATURES.map((f) => (
            <FeatureRow key={f.label} {...f} />
          ))}
        </View>

        {/* Yearly option note */}
        <View style={[styles.yearlyNote, { backgroundColor: C.success + '15', borderColor: C.success + '33' }]}>
          <Ionicons name="pricetag-outline" size={16} color={C.success} />
          <Text style={[styles.yearlyText, { color: C.success }]}>
            Save 2 months with the yearly plan — $49.99/year.
          </Text>
        </View>

        <View style={{ height: Spacing['3xl'] }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { flex: 1, fontSize: Typography.base, fontWeight: '700', textAlign: 'center' },
  scroll: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, gap: Spacing.base },

  // Hero
  heroCard: {
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    ...Shadow.glow,
  },
  heroTitle: { fontSize: Typography.xl, fontWeight: '800' },
  heroSub: {
    fontSize: Typography.sm,
    textAlign: 'center',
    lineHeight: 20,
  },

  // Plan cards
  planRow: { flexDirection: 'row', gap: Spacing.sm },

  // Web note
  webNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
  },
  webNoteText: { flex: 1, fontSize: Typography.xs, lineHeight: 18 },

  // Table
  tableCard: {
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1,
    gap: Spacing.sm,
    ...Shadow.card,
  },
  tableTitle: { fontSize: Typography.base, fontWeight: '600' },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
  },
  tableCol: { width: 72, fontSize: Typography.xs, fontWeight: '600', textAlign: 'center' },

  // Yearly
  yearlyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
  },
  yearlyText: { flex: 1, fontSize: Typography.xs, lineHeight: 18 },
});
