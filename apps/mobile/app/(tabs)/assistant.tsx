import React, { useState, useRef } from 'react';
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

const { width: SW } = Dimensions.get('window');

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

// ─── Mock suggestion chips ────────────────────────────────────────────────────

const QUICK_SUGGESTIONS = [
  { icon: 'pulse-outline', text: "How's my sleep trend" },
  { icon: 'today-outline', text: 'What should I focus today?' },
  { icon: 'trending-up-outline', text: 'How can I improve my habits' },
  { icon: 'analytics-outline', text: "How's my sleep trend ?" },
];

// ─── Mock habit preview cards (top row) ──────────────────────────────────────

const HABIT_CARDS = [
  { label: 'Stand Up, Optimal', value: '433', unit: 'kcal', color: '#E94444' },
  { label: 'Drink Water, Optimal', value: '433', unit: 'kcal', color: '#6366F1' },
  { label: 'Sleep, Optimal', value: '433', unit: 'kcal', color: '#3B82F6' },
];

// ─── Sub-components ───────────────────────────────────────────────────────────

function HabitMiniCard({
  label,
  value,
  unit,
  color,
}: {
  label: string;
  value: string;
  unit: string;
  color: string;
}) {
  const { colors: Colors } = useTheme();
  return (
    <View style={[mini.card, { borderTopColor: color, borderTopWidth: 2 }, { backgroundColor: Colors.surface }]}>
      <Text style={[mini.value, { color: Colors.textPrimary }]}>{value}</Text>
      <Text style={[mini.unit, { color: Colors.textSecondary }]}>{unit}</Text>
      <Text style={[mini.label, { color: Colors.textMuted }]} numberOfLines={2}>{label}</Text>
    </View>
  );
}

const mini = StyleSheet.create({
  card: {
    width: (SW - Spacing.base * 2 - Spacing.sm * 2) / 3,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 2,
    ...Shadow.card,
  },
  value: { color: Colors.textPrimary, fontSize: Typography.md, fontWeight: '700' },
  unit: { color: Colors.textSecondary, fontSize: Typography.xs },
  label: { color: Colors.textMuted, fontSize: Typography.xs, lineHeight: 15, marginTop: 4 },
});

function QuickChip({ icon, text, onPress }: { icon: string; text: string; onPress?: () => void }) {
  const { colors: Colors } = useTheme();
  return (
    <Pressable
      style={[chip.wrap, { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder }]}
      onPress={onPress}
    >
      <Ionicons name={icon as any} size={12} color={Colors.orange} style={{ marginRight: 4 }} />
      <Text style={[chip.text, { color: Colors.textSecondary }]} numberOfLines={1}>{text}</Text>
    </Pressable>
  );
}

const chip = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    paddingVertical: 6,
    paddingHorizontal: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  text: {
    color: Colors.textSecondary,
    fontSize: Typography.xs,
    maxWidth: 130,
  },
});

function ChatBubble({ message }: { message: Message }) {
  const { colors: Colors } = useTheme();
  const isUser = message.role === 'user';
  return (
    <View style={[bubble.row, isUser && bubble.rowUser]}>
      {!isUser && (
        <View style={[bubble.aiAvatar, { backgroundColor: Colors.orange + '22' }]}>
          <Ionicons name="sparkles" size={14} color={Colors.orange} />
        </View>
      )}
      <View style={[bubble.wrap, isUser ? bubble.wrapUser : [bubble.wrapAi, { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder }]]}>
        <Text style={[bubble.text, isUser ? [bubble.textUser, { color: Colors.white }] : { color: Colors.textPrimary }]}>{message.text}</Text>
      </View>
    </View>
  );
}

const bubble = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm, marginBottom: Spacing.sm },
  rowUser: { flexDirection: 'row-reverse' },
  aiAvatar: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: Colors.orange + '22',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  wrap: {
    maxWidth: SW * 0.72,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  wrapAi: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.surfaceBorder },
  wrapUser: { backgroundColor: Colors.orange },
  text: { color: Colors.textPrimary, fontSize: Typography.sm, lineHeight: 20 },
  textUser: { color: Colors.white },
});

// ─── Main screen ──────────────────────────────────────────────────────────────

const INITIAL_MESSAGES: Message[] = [
  {
    id: '1',
    role: 'assistant',
    text: "Hi! I'm your AI assistant.\nVariety of tools to help you understand and begin.",
  },
];

export default function AssistantScreen() {
  const { colors: Colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  // Theme color overrides layered on top of the static StyleSheet
  const t = {
    root: { backgroundColor: Colors.bg },
    title: { color: Colors.textPrimary },
    subtitle: { color: Colors.textSecondary },
    notifBtn: { backgroundColor: Colors.surface },
    avatar: { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder },
    greetingCard: { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder },
    greetingTitle: { color: Colors.textPrimary },
    suggestLabel: { color: Colors.textSecondary },
    inputBar: { borderTopColor: Colors.surfaceBorder, backgroundColor: Colors.bg },
    input: { backgroundColor: Colors.surface, color: Colors.textPrimary, borderColor: Colors.surfaceBorder },
    sendBtn: { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder },
    sendBtnActive: { backgroundColor: Colors.orange, borderColor: Colors.orange },
  };

  function sendMessage(text?: string) {
    const msg = text ?? input.trim();
    if (!msg) return;
    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: msg };
    const aiReply: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      text: "Great question! Based on your recent activity, here's what I found…",
    };
    setMessages((prev) => [...prev, userMsg, aiReply]);
    setInput('');
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }

  return (
    <SafeAreaView style={[styles.root, t.root]} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={80}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={[styles.title, t.title]}>AI Coach</Text>
            <Pressable style={[styles.notifBtn, t.notifBtn]}>
              <Ionicons name="notifications-outline" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>
          <Pressable>
            <View style={[styles.avatar, t.avatar]}>
              <Ionicons name="person" size={20} color={Colors.textSecondary} />
            </View>
          </Pressable>
        </View>
        <Text style={[styles.subtitle, t.subtitle]}>Data-driven recommendations for you</Text>

        {/* Top habit cards */}
        <View style={styles.cardsRow}>
          {HABIT_CARDS.map((c) => (
            <HabitMiniCard key={c.label} {...c} />
          ))}
        </View>

        {/* Chat area */}
        <ScrollView
          ref={scrollRef}
          style={styles.chat}
          contentContainerStyle={[styles.chatContent, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Greeting */}
          <View style={[styles.greetingCard, t.greetingCard]}>
            <Text style={[styles.greetingTitle, t.greetingTitle]}>
              Hello {user?.displayName ?? 'there'} 👋
            </Text>
            {messages.map((m) => (
              <ChatBubble key={m.id} message={m} />
            ))}
          </View>

          {/* Try Asking */}
          <View style={styles.suggestSection}>
            <Text style={[styles.suggestLabel, t.suggestLabel]}>Try Asking</Text>
            <View style={styles.suggestGrid}>
              {QUICK_SUGGESTIONS.map((s) => (
                <QuickChip key={s.text} {...s} onPress={() => sendMessage(s.text)} />
              ))}
            </View>
          </View>
        </ScrollView>

        {/* Input bar */}
        <View style={[styles.inputBar, t.inputBar]}>
          <Pressable style={styles.addBtn}>
            <Ionicons name="add-circle-outline" size={22} color={Colors.textSecondary} />
          </Pressable>
          <TextInput
            style={[styles.input, t.input]}
            value={input}
            onChangeText={setInput}
            placeholder="Ask me anything..."
            placeholderTextColor={Colors.textMuted}
            returnKeyType="send"
            onSubmitEditing={() => sendMessage()}
          />
          <TouchableOpacity
            style={[styles.sendBtn, t.sendBtn, input.trim() && [styles.sendBtnActive, t.sendBtnActive]]}
            onPress={() => sendMessage()}
            disabled={!input.trim()}
          >
            <Ionicons
              name="arrow-up"
              size={16}
              color={input.trim() ? Colors.white : Colors.textMuted}
            />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  kav: { flex: 1 },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { color: Colors.textPrimary, fontSize: Typography.xl, fontWeight: '700' },
  notifBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: Typography.xs,
    paddingHorizontal: Spacing.base,
    marginTop: 2,
    marginBottom: Spacing.base,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    marginRight: Spacing.base,
  },

  // Cards row
  cardsRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
    marginBottom: Spacing.base,
  },

  // Chat
  chat: { flex: 1 },
  chatContent: { paddingHorizontal: Spacing.base, paddingBottom: Spacing.base },
  greetingCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    marginBottom: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    gap: Spacing.sm,
    ...Shadow.card,
  },
  greetingTitle: {
    color: Colors.textPrimary,
    fontSize: Typography.xl,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },

  // Suggestions
  suggestSection: { gap: Spacing.sm },
  suggestLabel: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    fontWeight: '500',
  },
  suggestGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },

  // Input bar
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceBorder,
    backgroundColor: Colors.bg,
    paddingBottom: Spacing.base,
  },
  addBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 40,
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    color: Colors.textPrimary,
    fontSize: Typography.sm,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  sendBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  sendBtnActive: {
    backgroundColor: Colors.orange,
    borderColor: Colors.orange,
  },
});
