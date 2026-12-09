import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../constants/theme';
import { useTheme } from '../../lib/ThemeContext';
import { useUser } from '../../lib/UserContext';
import { supabase } from '../../lib/supabase';

const { width: SW } = Dimensions.get('window');

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface HabitCard {
  id: string;
  label: string;
  value: string;
  unit: string;
  color: string;
  icon: string;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function HabitMiniCard({ label, value, unit, color, icon }: HabitCard) {
  const { colors: C } = useTheme();
  return (
    <View style={[mini.card, { borderTopColor: color, borderTopWidth: 2, backgroundColor: C.surface }]}>
      <View style={[mini.iconBox, { backgroundColor: color + '22' }]}>
        <Ionicons name={icon as any} size={14} color={color} />
      </View>
      <Text style={[mini.value, { color: C.textPrimary }]}>{value}</Text>
      <Text style={[mini.unit, { color: C.textSecondary }]}>{unit}</Text>
      <Text style={[mini.label, { color: C.textMuted }]} numberOfLines={2}>{label}</Text>
    </View>
  );
}

const mini = StyleSheet.create({
  card: {
    width: (SW - Spacing.base * 2 - Spacing.sm * 2) / 3,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    gap: 2,
    ...Shadow.card,
  },
  iconBox: { width: 24, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  value: { fontSize: Typography.md, fontWeight: '700' },
  unit: { fontSize: Typography.xs },
  label: { fontSize: Typography.xs, lineHeight: 15, marginTop: 2 },
});

function QuickChip({ icon, text, onPress }: { icon: string; text: string; onPress?: () => void }) {
  const { colors: C } = useTheme();
  return (
    <Pressable style={[chip.wrap, { backgroundColor: C.surface, borderColor: C.surfaceBorder }]} onPress={onPress}>
      <Ionicons name={icon as any} size={12} color={C.orange} style={{ marginRight: 4 }} />
      <Text style={[chip.text, { color: C.textSecondary }]} numberOfLines={1}>{text}</Text>
    </Pressable>
  );
}

const chip = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.full, paddingVertical: 6, paddingHorizontal: Spacing.sm, borderWidth: 1 },
  text: { fontSize: Typography.xs, maxWidth: 130 },
});

function ChatBubble({ message }: { message: Message }) {
  const { colors: C } = useTheme();
  const isUser = message.role === 'user';
  return (
    <View style={[bubble.row, isUser && bubble.rowUser]}>
      {!isUser && (
        <View style={[bubble.aiAvatar, { backgroundColor: C.orange + '22' }]}>
          <Ionicons name="sparkles" size={14} color={C.orange} />
        </View>
      )}
      <View style={[
        bubble.wrap,
        isUser
          ? { backgroundColor: C.orange }
          : { backgroundColor: C.surface, borderWidth: 1, borderColor: C.surfaceBorder },
      ]}>
        <Text style={[bubble.text, { color: isUser ? '#fff' : C.textPrimary }]}>{message.text}</Text>
      </View>
    </View>
  );
}

const bubble = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm, marginBottom: Spacing.sm },
  rowUser: { flexDirection: 'row-reverse' },
  aiAvatar: { width: 28, height: 28, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  wrap: { maxWidth: SW * 0.72, borderRadius: Radius.lg, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md },
  text: { fontSize: Typography.sm, lineHeight: 20 },
});

// ─── Main screen ──────────────────────────────────────────────────────────────

const HABIT_COLORS = ['#F97316','#3B82F6','#8B5CF6','#22C55E','#EF4444','#F59E0B','#06B6D4','#EC4899'];

export default function AssistantScreen() {
  const { colors: C } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const scrollRef = useRef<ScrollView>(null);

  const [messages, setMessages] = useState<Message[]>([
    { id: '1', role: 'assistant', text: `Hi${user?.displayName ? ` ${user.displayName}` : ''}! I'm your AI assistant. Ask me anything about your habits and progress.` },
  ]);
  const [input, setInput] = useState('');
  const [habitCards, setHabitCards] = useState<HabitCard[]>([]);
  const [suggestions, setSuggestions] = useState<{ icon: string; text: string }[]>([]);
  const [streak, setStreak] = useState(0);
  const [totalCheckins, setTotalCheckins] = useState(0);

  const today = new Date().toISOString().slice(0, 10);

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const uid = session.user.id;

    const [habitsRes, logsRes] = await Promise.all([
      supabase.from('habits').select('id,title,color,icon,schedule_type,weekdays,target_per_day')
        .eq('user_id', uid).eq('kind', 'habit').is('archived_at', null).order('created_at'),
      supabase.from('habit_logs').select('habit_id,local_date,count')
        .eq('user_id', uid).gte('local_date', new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)),
    ]);

    const habits = habitsRes.data ?? [];
    const logs = logsRes.data ?? [];

    // Build habit cards — show streak count for each
    const cards: HabitCard[] = habits.slice(0, 3).map((h: any, i: number) => {
      // Count how many days this habit was logged in last 30 days
      const logCount = logs.filter((l: any) => l.habit_id === h.id).length;
      // Current streak for this habit
      let habitStreak = 0;
      for (let d = 1; d < 60; d++) {
        const date = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
        const dow = new Date(date + 'T12:00:00').getDay();
        const scheduled = h.schedule_type === 'daily' || (h.weekdays ?? []).includes(dow);
        if (!scheduled) continue;
        const done = logs.filter((l: any) => l.habit_id === h.id && l.local_date === date)
          .reduce((s: number, l: any) => s + l.count, 0) >= h.target_per_day;
        if (done) habitStreak++;
        else break;
      }
      return {
        id: h.id,
        label: h.title,
        value: String(habitStreak),
        unit: habitStreak === 1 ? 'day streak' : 'day streak',
        color: h.color || HABIT_COLORS[i % HABIT_COLORS.length],
        icon: h.icon || 'star-outline',
      };
    });
    setHabitCards(cards);

    // Compute overall streak & total checkins
    setTotalCheckins(logs.length);

    // Compute max streak across all habits
    let maxStreak = 0;
    for (const card of cards) {
      const n = parseInt(card.value, 10);
      if (n > maxStreak) maxStreak = n;
    }
    setStreak(maxStreak);

    // Build dynamic suggestions based on real data
    const todayLogs = logs.filter((l: any) => l.local_date === today);
    const doneTodayCount = new Set(todayLogs.map((l: any) => l.habit_id)).size;
    const remaining = habits.length - doneTodayCount;

    const dynamicSuggestions = [
      { icon: 'today-outline', text: remaining > 0 ? `${remaining} habit${remaining > 1 ? 's' : ''} left today` : 'All habits done today! 🎉' },
      { icon: 'flame-outline', text: `Your best streak is ${maxStreak} days` },
      { icon: 'trending-up-outline', text: `${logs.length} check-ins this month` },
      { icon: 'analytics-outline', text: 'How can I improve my habits?' },
    ];
    setSuggestions(dynamicSuggestions);

  }, [today]);

  useEffect(() => { load(); }, [load]);

  // Update greeting when user loads
  useEffect(() => {
    if (user?.displayName) {
      setMessages([{
        id: '1',
        role: 'assistant',
        text: `Hi ${user.displayName}! I'm your AI assistant.\nI can see your habits and progress. What would you like to know?`,
      }]);
    }
  }, [user?.displayName]);

  function sendMessage(text?: string) {
    const msg = text ?? input.trim();
    if (!msg) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: msg };

    // Smart reply based on real data
    let reply = "I'm looking into your data…";
    const lower = msg.toLowerCase();
    if (lower.includes('streak')) {
      reply = streak > 0
        ? `Your current best streak is ${streak} days. Keep it up — consistency is everything! 🔥`
        : `You haven't started a streak yet. Complete a habit today to begin! 💪`;
    } else if (lower.includes('today') || lower.includes('focus')) {
      const todayLogs = messages.filter(m => m.role === 'user').length;
      reply = habitCards.length > 0
        ? `You have ${habitCards.length} active habit${habitCards.length > 1 ? 's' : ''}. Focus on "${habitCards[0]?.label}" first — it has your longest streak.`
        : `You have no habits yet. Go to the Habits tab and create your first one!`;
    } else if (lower.includes('improve') || lower.includes('better')) {
      reply = totalCheckins > 0
        ? `You've logged ${totalCheckins} check-ins this month. Try to build a morning routine — habits done before 9AM have the highest completion rates.`
        : `Start small! Pick one habit and do it every day for 7 days to build momentum.`;
    } else if (lower.includes('progress') || lower.includes('stats')) {
      reply = `You have ${habitCards.length} active habits and ${totalCheckins} total check-ins this month. Your best streak is ${streak} days. ${streak >= 7 ? 'Amazing work! 🏆' : 'Keep going — 7 days is the first milestone!'}`;
    } else {
      reply = `That's a great question! Based on your ${habitCards.length} habits and ${totalCheckins} check-ins, you're building solid momentum. Keep showing up every day! 🔥`;
    }

    const aiReply: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      text: reply,
    };

    setMessages(prev => [...prev, userMsg, aiReply]);
    setInput('');
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: C.bg }]} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={80}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={[styles.title, { color: C.textPrimary }]}>AI Coach</Text>
            <View style={[styles.notifBtn, { backgroundColor: C.surface }]}>
              <Ionicons name="sparkles" size={16} color={C.orange} />
            </View>
          </View>
          <View style={[styles.avatar, { backgroundColor: C.surface, borderColor: C.surfaceBorder }]}>
            {user?.displayName ? (
              <Text style={[styles.avatarInitial, { color: C.orange }]}>
                {user.displayName.charAt(0).toUpperCase()}
              </Text>
            ) : (
              <Ionicons name="person" size={18} color={C.textSecondary} />
            )}
          </View>
        </View>
        <Text style={[styles.subtitle, { color: C.textSecondary }]}>
          Data-driven recommendations for you
        </Text>

        {/* Top habit cards — real data */}
        {habitCards.length > 0 && (
          <View style={styles.cardsRow}>
            {habitCards.map((c) => (
              <HabitMiniCard key={c.id} {...c} />
            ))}
          </View>
        )}

        {/* Chat area */}
        <ScrollView
          ref={scrollRef}
          style={styles.chat}
          contentContainerStyle={[styles.chatContent, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.greetingCard, { backgroundColor: C.surface, borderColor: C.surfaceBorder }]}>
            <Text style={[styles.greetingTitle, { color: C.textPrimary }]}>
              Hello {user?.displayName ?? 'there'} 👋
            </Text>
            {messages.map((m) => (
              <ChatBubble key={m.id} message={m} />
            ))}
          </View>

          {/* Dynamic suggestions */}
          {suggestions.length > 0 && (
            <View style={styles.suggestSection}>
              <Text style={[styles.suggestLabel, { color: C.textSecondary }]}>Try Asking</Text>
              <View style={styles.suggestGrid}>
                {suggestions.map((s) => (
                  <QuickChip key={s.text} {...s} onPress={() => sendMessage(s.text)} />
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Input bar */}
        <View style={[styles.inputBar, { borderTopColor: C.surfaceBorder, backgroundColor: C.bg }]}>
          <Pressable style={styles.addBtn}>
            <Ionicons name="add-circle-outline" size={22} color={C.textSecondary} />
          </Pressable>
          <TextInput
            style={[styles.input, { backgroundColor: C.surface, color: C.textPrimary, borderColor: C.surfaceBorder }]}
            value={input}
            onChangeText={setInput}
            placeholder="Ask me anything..."
            placeholderTextColor={C.textMuted}
            returnKeyType="send"
            onSubmitEditing={() => sendMessage()}
          />
          <TouchableOpacity
            style={[styles.sendBtn, { backgroundColor: input.trim() ? C.orange : C.surface, borderColor: input.trim() ? C.orange : C.surfaceBorder }]}
            onPress={() => sendMessage()}
            disabled={!input.trim()}
          >
            <Ionicons name="arrow-up" size={16} color={input.trim() ? '#fff' : C.textMuted} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  kav: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.base, paddingTop: Spacing.sm },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { fontSize: Typography.xl, fontWeight: '700' },
  notifBtn: { width: 32, height: 32, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  subtitle: { fontSize: Typography.xs, paddingHorizontal: Spacing.base, marginTop: 2, marginBottom: Spacing.base },
  avatar: { width: 36, height: 36, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginRight: Spacing.base },
  avatarInitial: { fontSize: Typography.base, fontWeight: '700' },
  cardsRow: { flexDirection: 'row', paddingHorizontal: Spacing.base, gap: Spacing.sm, marginBottom: Spacing.base },
  chat: { flex: 1 },
  chatContent: { paddingHorizontal: Spacing.base, paddingBottom: Spacing.base },
  greetingCard: { borderRadius: Radius.xl, padding: Spacing.base, marginBottom: Spacing.base, borderWidth: 1, gap: Spacing.sm, ...Shadow.card },
  greetingTitle: { fontSize: Typography.xl, fontWeight: '700', marginBottom: Spacing.xs },
  suggestSection: { gap: Spacing.sm },
  suggestLabel: { fontSize: Typography.sm, fontWeight: '500' },
  suggestGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  inputBar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm, borderTopWidth: 1, paddingBottom: Spacing.base },
  addBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, height: 40, borderRadius: Radius.full, paddingHorizontal: Spacing.md, fontSize: Typography.sm, borderWidth: 1 },
  sendBtn: { width: 32, height: 32, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
