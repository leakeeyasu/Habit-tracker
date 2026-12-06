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
            style={[wd.day, on && wd.dayOn]}
            onPress={() => toggle(i)}
          >
            <Text style={[wd.label, on && wd.labelOn]}>{d}</Text>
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
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  dayOn: {
    backgroundColor: Colors.orange + '33',
    borderColor: Colors.orange,
  },
  label: { color: Colors.textMuted, fontSize: Typography.xs, fontWeight: '600' },
  labelOn: { color: Colors.orange },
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
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Handle bar */}
      <View style={styles.handle} />

      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={12}>
          <Ionicons name="close" size={22} color={Colors.textSecondary} />
        </Pressable>
        <Text style={styles.title}>{mode === 'create' ? 'New Habit' : 'Edit Habit'}</Text>
        <TouchableOpacity onPress={handleSave} disabled={!title.trim()}>
          <Text style={[styles.saveBtn, !title.trim() && styles.saveBtnDisabled]}>Save</Text>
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
          <Text style={[styles.previewTitle, { color: title ? Colors.textPrimary : Colors.textMuted }]}>
            {title || 'Habit name…'}
          </Text>
        </View>

        {/* Title */}
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Name</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Morning Run"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="sentences"
            maxLength={60}
          />
        </View>

        {/* Colour */}
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Colour</Text>
          <View style={styles.paletteRow}>
            {PALETTE.map((c) => (
              <Pressable
                key={c}
                style={[
                  styles.swatch,
                  { backgroundColor: c },
                  color === c && styles.swatchSelected,
                ]}
                onPress={() => setColor(c)}
              >
                {color === c && (
                  <Ionicons name="checkmark" size={14} color={Colors.white} />
                )}
              </Pressable>
            ))}
          </View>
        </View>

        {/* Icon */}
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Icon</Text>
          <View style={styles.iconGrid}>
            {ICONS.map((ic) => (
              <Pressable
                key={ic.name}
                style={[
                  styles.iconOption,
                  icon === ic.name && { backgroundColor: color + '33', borderColor: color },
                ]}
                onPress={() => setIcon(ic.name)}
              >
                <Ionicons
                  name={ic.name as any}
                  size={20}
                  color={icon === ic.name ? color : Colors.textSecondary}
                />
                <Text
                  style={[
                    styles.iconLabel,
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
          <Text style={styles.fieldLabel}>Schedule</Text>
          <View style={styles.segmented}>
            {(['daily', 'weekdays'] as const).map((s) => (
              <Pressable
                key={s}
                style={[styles.segment, scheduleType === s && styles.segmentActive]}
                onPress={() => setScheduleType(s)}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    scheduleType === s && styles.segmentLabelActive,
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
          <Text style={styles.fieldLabel}>Daily target</Text>
          <View style={styles.counter}>
            <Pressable
              style={styles.counterBtn}
              onPress={() => setTargetPerDay(Math.max(1, targetPerDay - 1))}
            >
              <Ionicons name="remove" size={20} color={Colors.textPrimary} />
            </Pressable>
            <Text style={styles.counterVal}>{targetPerDay}</Text>
            <Pressable
              style={styles.counterBtn}
              onPress={() => setTargetPerDay(Math.min(99, targetPerDay + 1))}
            >
              <Ionicons name="add" size={20} color={Colors.textPrimary} />
            </Pressable>
          </View>
          <Text style={styles.counterHint}>
            Check off {targetPerDay} time{targetPerDay > 1 ? 's' : ''} per scheduled day to complete it
          </Text>
        </View>

        {/* Core / important flag */}
        <View style={styles.field}>
          <Pressable style={styles.coreRow} onPress={() => setIsCore(!isCore)}>
            <View>
              <Text style={styles.fieldLabel}>Mark as Important</Text>
              <Text style={styles.coreHint}>Highlights this habit at the top of your list</Text>
            </View>
            <View style={[styles.toggle, isCore && styles.toggleOn]}>
              <View style={[styles.toggleThumb, isCore && styles.toggleThumbOn]} />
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
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceBorder,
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
    borderBottomColor: Colors.surfaceBorder,
  },
  title: { color: Colors.textPrimary, fontSize: Typography.base, fontWeight: '700' },
  saveBtn: { color: Colors.orange, fontSize: Typography.base, fontWeight: '700' },
  saveBtnDisabled: { color: Colors.textMuted },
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
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    fontWeight: '600',
  },
  input: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    height: 48,
    color: Colors.textPrimary,
    fontSize: Typography.base,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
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
  swatchSelected: {
    borderWidth: 2,
    borderColor: Colors.white,
  },

  // Icon grid
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  iconOption: {
    width: (SW - Spacing.base * 2 - Spacing.sm * 5) / 6,
    alignItems: 'center',
    gap: 4,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  iconLabel: {
    color: Colors.textMuted,
    fontSize: 9,
    textAlign: 'center',
  },

  // Schedule segmented control
  segmented: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.md,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  segment: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: Radius.sm,
  },
  segmentActive: { backgroundColor: Colors.surface },
  segmentLabel: { color: Colors.textMuted, fontSize: Typography.sm },
  segmentLabelActive: { color: Colors.textPrimary, fontWeight: '600' },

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
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  counterVal: {
    color: Colors.textPrimary,
    fontSize: Typography['2xl'],
    fontWeight: '700',
    minWidth: 32,
    textAlign: 'center',
  },
  counterHint: { color: Colors.textMuted, fontSize: Typography.xs, lineHeight: 18 },

  // Core toggle
  coreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  coreHint: { color: Colors.textMuted, fontSize: Typography.xs, marginTop: 2 },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceBorder,
    padding: 2,
    justifyContent: 'center',
  },
  toggleOn: { backgroundColor: Colors.orange + '55' },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: Radius.full,
    backgroundColor: Colors.textMuted,
  },
  toggleThumbOn: {
    backgroundColor: Colors.orange,
    alignSelf: 'flex-end',
  },
});
