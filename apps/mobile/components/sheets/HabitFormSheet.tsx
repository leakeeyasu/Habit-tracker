/**
 * HabitFormSheet
 * Bottom-sheet style modal for creating or editing a habit.
 * Rendered as a full-screen modal route — push it via router.push('/habit/create')
 * or router.push('/habit/[id]/edit').
 *
 * Uses only core RN components (no third-party sheet library) so it works
 * on both iOS and Android without native modules.
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../constants/theme';
import { useTheme } from '../../lib/ThemeContext';

const { width: SW } = Dimensions.get('window');

// ─── Colour palette ───────────────────────────────────────────────────────────

const PALETTE = [
  '#F97316', // orange
  '#EF4444', // red
  '#F59E0B', // amber
  '#22C55E', // green
  '#06B6D4', // cyan
  '#3B82F6', // blue
  '#8B5CF6', // violet
  '#EC4899', // pink
];

// ─── Icon picker options ──────────────────────────────────────────────────────

const ICONS: Array<{ name: string; label: string }> = [
  { name: 'walk-outline', label: 'Walk' },
  { name: 'water-outline', label: 'Water' },
  { name: 'book-outline', label: 'Read' },
  { name: 'moon-outline', label: 'Sleep' },
  { name: 'nutrition-outline', label: 'Eat' },
  { name: 'barbell-outline', label: 'Gym' },
  { name: 'heart-outline', label: 'Health' },
  { name: 'musical-notes-outline', label: 'Music' },
  { name: 'code-slash-outline', label: 'Code' },
  { name: 'pencil-outline', label: 'Write' },
  { name: 'medkit-outline', label: 'Meds' },
  { name: 'bicycle-outline', label: 'Bike' },
];

// ─── Weekday selector ─────────────────────────────────────────────────────────

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function WeekdayPicker({
  selected,
  onChange,
}: {
  selected: number[];
  onChange: (days: number[]) => void;
}) {
  const { colors: C } = useTheme();

  function toggle(i: number) {
    if (selected.includes(i)) {
      onChange(selected.filter((d) => d !== i));
    } else {
      onChange([...selected, i].sort());
    }
  }
  return (
    <View style={wd.row}>
      {WEEKDAYS.map((d, i) => {
        const on = selected.includes(i);
        return (
          <Pressable
            key={i}
            style={[
              wd.day,
              { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder },
              on && { backgroundColor: C.orange + '33', borderColor: C.orange },
            ]}
            onPress={() => toggle(i)}
          >
            <Text style={[wd.label, { color: C.textMuted }, on && { color: C.orange }]}>{d}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const wd = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.sm },
  day: {
    flex: 1,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  label: { fontSize: Typography.xs, fontWeight: '600' },
});

// ─── Props ────────────────────────────────────────────────────────────────────

export interface HabitFormValues {
  title: string;
  color: string;
  icon: string;
  scheduleType: 'daily' | 'weekdays';
  weekdays: number[];
  targetPerDay: number;
  isCore: boolean;
}

interface Props {
  initialValues?: Partial<HabitFormValues>;
  onSave: (values: HabitFormValues) => void;
  onClose: () => void;
  mode: 'create' | 'edit';
}

// ─── Component ────────────────────────────────────────────────────────────────

export function HabitFormSheet({ initialValues, onSave, onClose, mode }: Props) {
  const { colors: C } = useTheme();

  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [color, setColor] = useState(initialValues?.color ?? Colors.orange);
  const [icon, setIcon] = useState(initialValues?.icon ?? 'walk-outline');
  const [scheduleType, setScheduleType] = useState<'daily' | 'weekdays'>(
    initialValues?.scheduleType ?? 'daily'
  );
  const [weekdays, setWeekdays] = useState<number[]>(
    initialValues?.weekdays ?? [1, 2, 3, 4, 5]
  );
  const [targetPerDay, setTargetPerDay] = useState(initialValues?.targetPerDay ?? 1);
  const [isCore, setIsCore] = useState(initialValues?.isCore ?? false);

  function handleSave() {
    if (!title.trim()) return;
    onSave({ title: title.trim(), color, icon, scheduleType, weekdays, targetPerDay, isCore });
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: C.surface }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Handle bar */}
      <View style={[styles.handle, { backgroundColor: C.surfaceBorder }]} />

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: C.surfaceBorder }]}>
        <Pressable onPress={onClose} hitSlop={12}>
          <Ionicons name="close" size={22} color={C.textSecondary} />
        </Pressable>
        <Text style={[styles.title, { color: C.textPrimary }]}>{mode === 'create' ? 'New Habit' : 'Edit Habit'}</Text>
        <TouchableOpacity onPress={handleSave} disabled={!title.trim()}>
          <Text style={[styles.saveBtn, { color: C.orange }, !title.trim() && { color: C.textMuted }]}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Preview pill */}
        <View style={[styles.preview, { backgroundColor: color + '22', borderColor: color + '55' }]}>
          <View style={[styles.previewIcon, { backgroundColor: color + '33' }]}>
            <Ionicons name={icon as any} size={22} color={color} />
          </View>
          <Text style={[styles.previewTitle, { color: title ? C.textPrimary : C.textMuted }]}>
            {title || 'Habit name…'}
          </Text>
        </View>

        {/* Title */}
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Name</Text>
          <TextInput
            style={[styles.input, { backgroundColor: C.surfaceAlt, color: C.textPrimary, borderColor: C.surfaceBorder }]}
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Morning Run"
            placeholderTextColor={C.textMuted}
            autoCapitalize="sentences"
            maxLength={60}
          />
        </View>

        {/* Colour */}
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Colour</Text>
          <View style={styles.paletteRow}>
            {PALETTE.map((c) => (
              <Pressable
                key={c}
                style={[
                  styles.swatch,
                  { backgroundColor: c },
                  color === c && { borderWidth: 2, borderColor: C.white },
                ]}
                onPress={() => setColor(c)}
              >
                {color === c && (
                  <Ionicons name="checkmark" size={14} color={C.white} />
                )}
              </Pressable>
            ))}
          </View>
        </View>

        {/* Icon */}
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Icon</Text>
          <View style={styles.iconGrid}>
            {ICONS.map((ic) => (
              <Pressable
                key={ic.name}
                style={[
                  styles.iconOption,
                  { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder },
                  icon === ic.name && { backgroundColor: color + '33', borderColor: color },
                ]}
                onPress={() => setIcon(ic.name)}
              >
                <Ionicons
                  name={ic.name as any}
                  size={20}
                  color={icon === ic.name ? color : C.textSecondary}
                />
                <Text
                  style={[
                    styles.iconLabel,
                    { color: C.textMuted },
                    icon === ic.name && { color: color },
                  ]}
                >
                  {ic.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Schedule */}
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Schedule</Text>
          <View style={[styles.segmented, { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder }]}>
            {(['daily', 'weekdays'] as const).map((s) => (
              <Pressable
                key={s}
                style={[
                  styles.segment,
                  scheduleType === s && { backgroundColor: C.surface },
                ]}
                onPress={() => setScheduleType(s)}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: C.textMuted },
                    scheduleType === s && { color: C.textPrimary, fontWeight: '600' },
                  ]}
                >
                  {s === 'daily' ? 'Every day' : 'Specific days'}
                </Text>
              </Pressable>
            ))}
          </View>
          {scheduleType === 'weekdays' && (
            <WeekdayPicker selected={weekdays} onChange={setWeekdays} />
          )}
        </View>

        {/* Target */}
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Daily target</Text>
          <View style={styles.counter}>
            <Pressable
              style={[styles.counterBtn, { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder }]}
              onPress={() => setTargetPerDay(Math.max(1, targetPerDay - 1))}
            >
              <Ionicons name="remove" size={20} color={C.textPrimary} />
            </Pressable>
            <Text style={[styles.counterVal, { color: C.textPrimary }]}>{targetPerDay}</Text>
            <Pressable
              style={[styles.counterBtn, { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder }]}
              onPress={() => setTargetPerDay(Math.min(99, targetPerDay + 1))}
            >
              <Ionicons name="add" size={20} color={C.textPrimary} />
            </Pressable>
          </View>
          <Text style={[styles.counterHint, { color: C.textMuted }]}>
            Check off {targetPerDay} time{targetPerDay > 1 ? 's' : ''} per scheduled day to complete it
          </Text>
        </View>

        {/* Core / important flag */}
        <View style={styles.field}>
          <Pressable
            style={[styles.coreRow, { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder }]}
            onPress={() => setIsCore(!isCore)}
          >
            <View>
              <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Mark as Important</Text>
              <Text style={[styles.coreHint, { color: C.textMuted }]}>Highlights this habit at the top of your list</Text>
            </View>
            <View style={[styles.toggle, { backgroundColor: C.surfaceBorder }, isCore && { backgroundColor: C.orange + '55' }]}>
              <View style={[styles.toggleThumb, { backgroundColor: C.textMuted }, isCore && { backgroundColor: C.orange, alignSelf: 'flex-end' }]} />
            </View>
          </Pressable>
        </View>

        <View style={{ height: Spacing['4xl'] }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: Radius.full,
    alignSelf: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  title: { fontSize: Typography.base, fontWeight: '700' },
  saveBtn: { fontSize: Typography.base, fontWeight: '700' },
  content: { paddingHorizontal: Spacing.base, paddingTop: Spacing.base, gap: Spacing.base },

  // Preview
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1,
  },
  previewIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTitle: { fontSize: Typography.md, fontWeight: '600' },

  // Fields
  field: { gap: Spacing.sm },
  fieldLabel: {
    fontSize: Typography.sm,
    fontWeight: '600',
  },
  input: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    height: 48,
    fontSize: Typography.base,
    borderWidth: 1,
  },

  // Palette
  paletteRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Icon grid
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  iconOption: {
    width: (SW - Spacing.base * 2 - Spacing.sm * 5) / 6,
    alignItems: 'center',
    gap: 4,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  iconLabel: {
    fontSize: 9,
    textAlign: 'center',
  },

  // Schedule segmented control
  segmented: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    padding: 3,
    borderWidth: 1,
  },
  segment: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: Radius.sm,
  },
  segmentLabel: { fontSize: Typography.sm },

  // Counter
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xl,
    alignSelf: 'flex-start',
  },
  counterBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  counterVal: {
    fontSize: Typography['2xl'],
    fontWeight: '700',
    minWidth: 32,
    textAlign: 'center',
  },
  counterHint: { fontSize: Typography.xs, lineHeight: 18 },

  // Core toggle
  coreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
  },
  coreHint: { fontSize: Typography.xs, marginTop: 2 },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: Radius.full,
    padding: 2,
    justifyContent: 'center',
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: Radius.full,
  },
});
