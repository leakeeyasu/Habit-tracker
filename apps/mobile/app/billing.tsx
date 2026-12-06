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
  function Cell({ val }: { val: string | boolean }) {
    if (typeof val === 'boolean') {
      return (
        <View style={fr.cell}>
          <Ionicons
            name={val ? 'checkmark-circle' : 'close-circle'}
            size={18}
            color={val ? Colors.success : Colors.textMuted}
          />
        </View>
      );
    }
    return (
      <View style={fr.cell}>
        <Text style={fr.cellText}>{val}</Text>
      </View>
    );
  }

  return (
    <View style={fr.row}>
      <Text style={fr.label}>{label}</Text>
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
    borderBottomColor: Colors.surfaceBorder,
  },
  label: { flex: 1, color: Colors.textSecondary, fontSize: Typography.sm },
  cell: { width: 72, alignItems: 'center' },
  cellText: { color: Colors.textPrimary, fontSize: Typography.sm, fontWeight: '600' },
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
  return (
    <View
      style={[
        pc.card,
        highlight && pc.cardHighlight,
      ]}
    >
      {highlight && (
        <View style={pc.popularBadge}>
          <Ionicons name="star" size={11} color={Colors.orange} />
          <Text style={pc.popularText}>Most Popular</Text>
        </View>
      )}
      <Text style={pc.name}>{name}</Text>
      <View style={pc.priceRow}>
        <Text style={pc.price}>{price}</Text>
        <Text style={pc.period}>{period}</Text>
      </View>
      {features.map((f) => (
        <View key={f} style={pc.featureRow}>
          <Ionicons name="checkmark-circle" size={15} color={Colors.success} />
          <Text style={pc.featureText}>{f}</Text>
        </View>
      ))}
      <TouchableOpacity
        style={[pc.cta, highlight ? pc.ctaHighlight : pc.ctaDefault, current && pc.ctaCurrent]}
        onPress={onCta}
        disabled={current}
        activeOpacity={0.85}
      >
        <Text style={[pc.ctaText, !highlight && pc.ctaTextDim, current && pc.ctaTextCurrent]}>
          {current ? 'Current Plan' : ctaLabel}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const pc = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    flex: 1,
    ...Shadow.card,
  },
  cardHighlight: {
    borderColor: Colors.orange + '66',
    backgroundColor: Colors.orange + '0A',
  },
  popularBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: Colors.orange + '22',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
    marginBottom: Spacing.xs,
  },
  popularText: { color: Colors.orange, fontSize: 10, fontWeight: '700' },
  name: { color: Colors.textPrimary, fontSize: Typography.base, fontWeight: '700' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  price: { color: Colors.textPrimary, fontSize: Typography['2xl'], fontWeight: '800' },
  period: { color: Colors.textSecondary, fontSize: Typography.xs },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  featureText: { color: Colors.textSecondary, fontSize: Typography.xs, flex: 1 },
  cta: {
    borderRadius: Radius.full,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  ctaDefault: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  ctaHighlight: { backgroundColor: Colors.orange },
  ctaCurrent: {
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  ctaText: { color: Colors.white, fontSize: Typography.sm, fontWeight: '700' },
  ctaTextDim: { color: Colors.textPrimary },
  ctaTextCurrent: { color: Colors.textMuted },
});

// ─── Main screen ─────────────────────────────────────────────────────────────

const WEB_DASHBOARD_URL = 'https://habittracker.app/billing'; // replace with real URL

export default function BillingScreen() {
  const plan: 'free' | 'pro' = 'free'; // replace with store subscription

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.topTitle}>Plans & Billing</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={styles.heroCard}>
          <Ionicons name="star" size={32} color={Colors.orange} />
          <Text style={styles.heroTitle}>Upgrade to Pro</Text>
          <Text style={styles.heroSub}>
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
        <View style={styles.webNote}>
          <Ionicons name="information-circle-outline" size={16} color={Colors.textMuted} />
          <Text style={styles.webNoteText}>
            Billing is managed on the web dashboard. Tap Upgrade to open it in your browser.
          </Text>
        </View>

        {/* Feature table */}
        <View style={styles.tableCard}>
          <Text style={styles.tableTitle}>Full Comparison</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableCol, { flex: 1 }]}>Feature</Text>
            <Text style={styles.tableCol}>Free</Text>
            <Text style={[styles.tableCol, { color: Colors.orange }]}>Pro</Text>
          </View>
          {FEATURES.map((f) => (
            <FeatureRow key={f.label} {...f} />
          ))}
        </View>

        {/* Yearly option note */}
        <View style={styles.yearlyNote}>
          <Ionicons name="pricetag-outline" size={16} color={Colors.success} />
          <Text style={styles.yearlyText}>
            Save 2 months with the yearly plan — $49.99/year.
          </Text>
        </View>

        <View style={{ height: Spacing['3xl'] }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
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
  topTitle: { flex: 1, color: Colors.textPrimary, fontSize: Typography.base, fontWeight: '700', textAlign: 'center' },
  scroll: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, gap: Spacing.base },

  // Hero
  heroCard: {
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.orange + '33',
    ...Shadow.glow,
  },
  heroTitle: { color: Colors.textPrimary, fontSize: Typography.xl, fontWeight: '800' },
  heroSub: {
    color: Colors.textSecondary,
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
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  webNoteText: { flex: 1, color: Colors.textMuted, fontSize: Typography.xs, lineHeight: 18 },

  // Table
  tableCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    gap: Spacing.sm,
    ...Shadow.card,
  },
  tableTitle: { color: Colors.textPrimary, fontSize: Typography.base, fontWeight: '600' },
  tableHeader: { flexDirection: 'row', alignItems: 'center', paddingBottom: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.surfaceBorder },
  tableCol: { width: 72, color: Colors.textSecondary, fontSize: Typography.xs, fontWeight: '600', textAlign: 'center' },

  // Yearly
  yearlyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.success + '15',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.success + '33',
  },
  yearlyText: { flex: 1, color: Colors.success, fontSize: Typography.xs, lineHeight: 18 },
});
