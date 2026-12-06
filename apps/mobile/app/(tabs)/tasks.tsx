import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../constants/theme';
import { useTheme } from '../../lib/ThemeContext';
import { supabase, ensureUserProfile } from '../../lib/supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

type Priority = 'high' | 'medium' | 'low';

interface Task {
  id: string;
  title: string;
  due_date: string | null;
  done: boolean;         // true if habit_logs has an entry for today
  priority: Priority;    // stored in color field as 'high'|'medium'|'low'
}

// ─── Constants ────────────────────────────────────────────────────────────────

const PRIORITY_OPTIONS: Priority[] = ['high', 'medium', 'low'];
const DUE_OPTIONS = ['Today', 'Tomorrow', 'This week'];

function todayISO() { return new Date().toISOString().slice(0, 10); }
function tomorrowISO() {
  const d = new Date(); d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}
function dueLabelToISO(label: string) {
  if (label === 'Today') return todayISO();
  if (label === 'Tomorrow') return tomorrowISO();
  const d = new Date(); d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}
function isoToDueLabel(iso: string | null) {
  if (!iso) return '';
  if (iso === todayISO()) return 'Today';
  if (iso === tomorrowISO()) return 'Tomorrow';
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ─── Task row ─────────────────────────────────────────────────────────────────

function TaskItem({
  task,
  onToggle,
  onDelete,
}: {
  task: Task;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { colors: Colors } = useTheme();
  const PRIORITY_COLOR: Record<Priority, string> = {
    high: Colors.error,
    medium: Colors.warning,
    low: Colors.success,
  };
  return (
    <View style={[item.wrap, task.done && item.wrapDone, { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder }]}>
      <Pressable onPress={onToggle} style={item.check} hitSlop={10}>
        <View style={[item.checkBox, task.done && [item.checkBoxDone, { backgroundColor: Colors.success, borderColor: Colors.success }]]}>
          {task.done && <Ionicons name="checkmark" size={12} color={Colors.white} />}
        </View>
      </Pressable>
      <View style={item.info}>
        <Text style={[item.title, { color: Colors.textPrimary }, task.done && [item.titleDone, { color: Colors.textMuted }]]} numberOfLines={2}>{task.title}</Text>
        <View style={item.meta}>
          {task.due_date && (
            <>
              <Ionicons name="calendar-outline" size={12} color={Colors.textMuted} />
              <Text style={[item.metaText, { color: Colors.textMuted }]}>{isoToDueLabel(task.due_date)}</Text>
            </>
          )}
          <View style={[item.priorityBadge, { backgroundColor: PRIORITY_COLOR[task.priority] + '22' }]}>
            <Text style={[item.priorityText, { color: PRIORITY_COLOR[task.priority] }]}>
              {task.priority}
            </Text>
          </View>
        </View>
      </View>
      <Pressable onPress={onDelete} hitSlop={10} style={item.deleteBtn}>
        <Ionicons name="trash-outline" size={16} color={Colors.textMuted} />
      </Pressable>
    </View>
  );
}

const item = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.md, borderWidth: 1, borderColor: Colors.surfaceBorder, ...Shadow.card },
  wrapDone: { opacity: 0.55 },
  check: { justifyContent: 'center' },
  checkBox: { width: 24, height: 24, borderRadius: Radius.full, borderWidth: 2, borderColor: Colors.surfaceBorder, alignItems: 'center', justifyContent: 'center' },
  checkBoxDone: { backgroundColor: Colors.success, borderColor: Colors.success },
  info: { flex: 1, gap: 5 },
  title: { color: Colors.textPrimary, fontSize: Typography.base, fontWeight: '500', lineHeight: 20 },
  titleDone: { textDecorationLine: 'line-through', color: Colors.textMuted },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  metaText: { color: Colors.textMuted, fontSize: Typography.xs, flex: 1 },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.full },
  priorityText: { fontSize: 10, fontWeight: '600', textTransform: 'capitalize' },
  deleteBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.sm },
});

// ─── Add task modal ───────────────────────────────────────────────────────────

function AddTaskModal({
  visible, onClose, onAdd,
}: {
  visible: boolean;
  onClose: () => void;
  onAdd: (title: string, priority: Priority, dueDate: string) => Promise<void>;
}) {
  const { colors: Colors } = useTheme();
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [dueDate, setDueDate] = useState('Today');
  const [saving, setSaving] = useState(false);
  const insets = useSafeAreaInsets();

  const PRIORITY_COLOR: Record<Priority, string> = {
    high: Colors.error,
    medium: Colors.warning,
    low: Colors.success,
  };

  const t = {
    sheet: { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder },
    handle: { backgroundColor: Colors.surfaceBorder },
    headerTitle: { color: Colors.textPrimary },
    saveBtn: { color: Colors.orange },
    saveBtnDisabled: { color: Colors.textMuted },
    fieldLabel: { color: Colors.textSecondary },
    input: { backgroundColor: Colors.surfaceAlt, color: Colors.textPrimary, borderColor: Colors.surfaceBorder },
    optionChip: { backgroundColor: Colors.surfaceAlt, borderColor: Colors.surfaceBorder },
    optionChipText: { color: Colors.textSecondary },
  };

  async function handleAdd() {
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onAdd(title.trim(), priority, dueDate);
      setTitle(''); setPriority('medium'); setDueDate('Today');
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={modal.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={modal.kav}>
        <View style={[modal.sheet, t.sheet, { paddingBottom: insets.bottom + Spacing.base }]}>
          <View style={[modal.handle, t.handle]} />
          <View style={modal.header}>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={Colors.textSecondary} />
            </Pressable>
            <Text style={[modal.headerTitle, t.headerTitle]}>New Task</Text>
            <TouchableOpacity onPress={handleAdd} disabled={!title.trim() || saving}>
              {saving
                ? <ActivityIndicator color={Colors.orange} size="small" />
                : <Text style={[modal.saveBtn, !title.trim() && [modal.saveBtnDisabled, t.saveBtnDisabled]]}>Add</Text>
              }
            </TouchableOpacity>
          </View>

          <View style={modal.field}>
            <Text style={[modal.fieldLabel, t.fieldLabel]}>Task</Text>
            <TextInput
              style={[modal.input, t.input]}
              value={title}
              onChangeText={setTitle}
              placeholder="What do you need to do?"
              placeholderTextColor={Colors.textMuted}
              autoFocus returnKeyType="done"
              onSubmitEditing={handleAdd}
              autoCapitalize="sentences"
            />
          </View>

          <View style={modal.field}>
            <Text style={[modal.fieldLabel, t.fieldLabel]}>Priority</Text>
            <View style={modal.optionRow}>
              {PRIORITY_OPTIONS.map((p) => (
                <Pressable
                  key={p}
                  style={[modal.optionChip, t.optionChip, priority === p && { backgroundColor: PRIORITY_COLOR[p] + '22', borderColor: PRIORITY_COLOR[p] + '88' }]}
                  onPress={() => setPriority(p)}
                >
                  <Text style={[modal.optionChipText, t.optionChipText, priority === p && { color: PRIORITY_COLOR[p], fontWeight: '600' }]}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={modal.field}>
            <Text style={[modal.fieldLabel, t.fieldLabel]}>Due</Text>
            <View style={modal.optionRow}>
              {DUE_OPTIONS.map((d) => (
                <Pressable
                  key={d}
                  style={[modal.optionChip, t.optionChip, dueDate === d && { backgroundColor: Colors.orange + '22', borderColor: Colors.orange + '88' }]}
                  onPress={() => setDueDate(d)}
                >
                  <Text style={[modal.optionChipText, t.optionChipText, dueDate === d && { color: Colors.orange, fontWeight: '600' }]}>{d}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const modal = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  kav: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, gap: Spacing.base, borderTopWidth: 1, borderColor: Colors.surfaceBorder },
  handle: { width: 40, height: 4, borderRadius: Radius.full, backgroundColor: Colors.surfaceBorder, alignSelf: 'center', marginBottom: Spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { color: Colors.textPrimary, fontSize: Typography.base, fontWeight: '700' },
  saveBtn: { color: Colors.orange, fontSize: Typography.base, fontWeight: '700' },
  saveBtnDisabled: { color: Colors.textMuted },
  field: { gap: Spacing.sm },
  fieldLabel: { color: Colors.textSecondary, fontSize: Typography.sm, fontWeight: '600' },
  input: { backgroundColor: Colors.surfaceAlt, borderRadius: Radius.md, paddingHorizontal: Spacing.md, height: 48, color: Colors.textPrimary, fontSize: Typography.base, borderWidth: 1, borderColor: Colors.surfaceBorder },
  optionRow: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  optionChip: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.full, backgroundColor: Colors.surfaceAlt, borderWidth: 1, borderColor: Colors.surfaceBorder },
  optionChipText: { color: Colors.textSecondary, fontSize: Typography.sm },
});

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({ onAdd }: { onAdd: () => void }) {
  const { colors: Colors } = useTheme();
  return (
    <View style={empty.wrap}>
      <View style={[empty.iconBox, { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder }]}>
        <Ionicons name="checkbox-outline" size={36} color={Colors.textMuted} />
      </View>
      <Text style={[empty.title, { color: Colors.textPrimary }]}>No tasks yet</Text>
      <Text style={[empty.sub, { color: Colors.textSecondary }]}>Tap the + button to add your first task</Text>
      <TouchableOpacity style={empty.btn} onPress={onAdd} activeOpacity={0.85}>
        <Ionicons name="add" size={18} color={Colors.white} />
        <Text style={[empty.btnText, { color: Colors.white }]}>Add Task</Text>
      </TouchableOpacity>
    </View>
  );
}
const empty = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, paddingTop: Spacing['4xl'] },
  iconBox: { width: 72, height: 72, borderRadius: Radius.full, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.surfaceBorder },
  title: { color: Colors.textPrimary, fontSize: Typography.md, fontWeight: '700' },
  sub: { color: Colors.textSecondary, fontSize: Typography.sm, textAlign: 'center' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: Colors.orange, borderRadius: Radius.full, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.lg, marginTop: Spacing.sm },
  btnText: { color: Colors.white, fontSize: Typography.base, fontWeight: '700' },
});

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function TasksScreen() {
  const { colors: Colors } = useTheme();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const insets = useSafeAreaInsets();
  const today = todayISO();

  const t = {
    root: { backgroundColor: Colors.bg },
    title: { color: Colors.textPrimary },
    subtitle: { color: Colors.textSecondary },
    sectionLabel: { color: Colors.textMuted },
  };

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const uid = session.user.id;

    // Load tasks (kind='task') and their logs for today
    const [habitsRes, logsRes] = await Promise.all([
      supabase.from('habits')
        .select('id,title,color,due_date')
        .eq('user_id', uid)
        .eq('kind', 'task')
        .is('archived_at', null)
        .order('created_at', { ascending: false }),
      supabase.from('habit_logs')
        .select('habit_id')
        .eq('user_id', uid)
        .eq('local_date', today),
    ]);

    if (habitsRes.data) {
      const doneTodayIds = new Set((logsRes.data ?? []).map((l: any) => l.habit_id));
      setTasks(habitsRes.data.map((h: any) => ({
        id: h.id,
        title: h.title,
        due_date: h.due_date,
        done: doneTodayIds.has(h.id),
        // We store priority in the color field as a word
        priority: (['high','medium','low'].includes(h.color) ? h.color : 'medium') as Priority,
      })));
    }
  }, [today]);

  useEffect(() => { load().finally(() => setLoading(false)); }, [load]);

  async function addTask(title: string, priority: Priority, dueDateLabel: string) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Not signed in');

    // Ensure profile row exists before inserting task (fixes FK constraint)
    await ensureUserProfile(session);

    const { error } = await supabase.from('habits').insert({
      user_id: session.user.id,
      title,
      kind: 'task',
      schedule_type: 'daily',
      weekdays: [],
      target_per_day: 1,
      color: priority,          // repurpose color field to store priority
      icon: 'checkbox-outline',
      due_date: dueLabelToISO(dueDateLabel),
    });
    if (error) throw error;
    await load();
  }

  async function toggleTask(task: Task) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const uid = session.user.id;

    if (task.done) {
      // Remove today's log
      await supabase.from('habit_logs')
        .delete()
        .eq('habit_id', task.id)
        .eq('user_id', uid)
        .eq('local_date', today);
    } else {
      // Add a log for today
      await supabase.from('habit_logs').insert({
        habit_id: task.id,
        user_id: uid,
        local_date: today,
        count: 1,
        completed_at: new Date().toISOString(),
      });
    }

    // Optimistic update
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, done: !t.done } : t));
  }

  async function deleteTask(id: string) {
    Alert.alert('Delete Task', 'Remove this task permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('habits').update({ archived_at: new Date().toISOString() }).eq('id', id);
          setTasks(prev => prev.filter(t => t.id !== id));
        },
      },
    ]);
  }

  const pending = tasks.filter(t => !t.done);
  const done = tasks.filter(t => t.done);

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
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, t.title]}>Tasks</Text>
          <Text style={[styles.subtitle, t.subtitle]}>{pending.length} pending · {done.length} done</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowModal(true)} activeOpacity={0.8}>
          <Ionicons name="add" size={24} color={Colors.white} />
        </TouchableOpacity>
      </View>

      {tasks.length === 0 ? (
        <EmptyState onAdd={() => setShowModal(true)} />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + Spacing['2xl'] }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={Colors.orange} />
          }
        >
          {pending.length > 0 && (
            <>
              <Text style={[styles.sectionLabel, t.sectionLabel]}>Pending</Text>
              {pending.map(t => (
                <TaskItem key={t.id} task={t} onToggle={() => toggleTask(t)} onDelete={() => deleteTask(t.id)} />
              ))}
            </>
          )}
          {done.length > 0 && (
            <>
              <Text style={[styles.sectionLabel, t.sectionLabel, pending.length > 0 && { marginTop: Spacing.base }]}>Completed</Text>
              {done.map(t => (
                <TaskItem key={t.id} task={t} onToggle={() => toggleTask(t)} onDelete={() => deleteTask(t.id)} />
              ))}
            </>
          )}
        </ScrollView>
      )}

      <AddTaskModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        onAdd={addTask}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, paddingBottom: Spacing.base },
  title: { color: Colors.textPrimary, fontSize: Typography['2xl'], fontWeight: '700' },
  subtitle: { color: Colors.textSecondary, fontSize: Typography.sm, marginTop: 2 },
  addBtn: { width: 42, height: 42, borderRadius: Radius.full, backgroundColor: Colors.orange, alignItems: 'center', justifyContent: 'center', marginTop: 2, ...Shadow.card },
  list: { paddingHorizontal: Spacing.base, gap: Spacing.sm },
  sectionLabel: { color: Colors.textMuted, fontSize: Typography.xs, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: Spacing.xs },
});
