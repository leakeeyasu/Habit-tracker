import React, { useState, useEffect, useCallback } from 'react';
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
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Colors, Typography, Radius, Spacing, Shadow } from '../../constants/theme';
import { signOut, supabase } from '../../lib/supabase';
import { useUser } from '../../lib/UserContext';
import { useTheme } from '../../lib/ThemeContext';
import {
  requestPermission,
  scheduleStreakReminder,
  scheduleHabitReminders,
  scheduleTaskAlerts,
} from '../../lib/notifications';

// ─── Timezone list ────────────────────────────────────────────────────────────

const TIMEZONES = [
  'UTC', 'UTC+1', 'UTC+2', 'UTC+3', 'UTC+3:30', 'UTC+4', 'UTC+4:30',
  'UTC+5', 'UTC+5:30', 'UTC+5:45', 'UTC+6', 'UTC+6:30', 'UTC+7',
  'UTC+8', 'UTC+9', 'UTC+9:30', 'UTC+10', 'UTC+11', 'UTC+12',
  'UTC-1', 'UTC-2', 'UTC-3', 'UTC-4', 'UTC-5', 'UTC-6', 'UTC-7',
  'UTC-8', 'UTC-9', 'UTC-10', 'UTC-11', 'UTC-12',
];

// ─── Avatar colors ────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  '#F97316', '#3B82F6', '#8B5CF6', '#22C55E',
  '#EF4444', '#F59E0B', '#06B6D4', '#EC4899',
];

// ─── Edit Profile Modal ───────────────────────────────────────────────────────

function EditProfileModal({
  visible,
  onClose,
  initialName,
  initialTimezone,
  initialAvatarColor,
  initialPhotoUrl,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  initialName: string;
  initialTimezone: string;
  initialAvatarColor: string;
  initialPhotoUrl: string | null;
  onSaved: (name: string, timezone: string, avatarColor: string, photoUrl: string | null) => void;
}) {
  const { colors: C } = useTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(initialName);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [avatarColor, setAvatarColor] = useState(initialAvatarColor);
  const [photoUri, setPhotoUri] = useState<string | null>(initialPhotoUrl);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showTzPicker, setShowTzPicker] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(initialName);
      setTimezone(initialTimezone);
      setAvatarColor(initialAvatarColor);
      setPhotoUri(initialPhotoUrl);
    }
  }, [visible, initialName, initialTimezone, initialAvatarColor, initialPhotoUrl]);

  // ── Photo picker ────────────────────────────────────────────────────────────

  async function pickPhoto(source: 'library' | 'camera') {
    // Request permission
    if (source === 'camera') {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Allow camera access in Settings to take a photo.');
        return;
      }
    } else {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Allow photo library access in Settings to pick a photo.');
        return;
      }
    }

    const result = source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: 'images', allowsEditing: true, aspect: [1, 1], quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', allowsEditing: true, aspect: [1, 1], quality: 0.7 });

    if (!result.canceled && result.assets[0]) {
      await uploadPhoto(result.assets[0].uri);
    }
  }

  async function showPhotoPicker() {
    Alert.alert('Profile Photo', 'Choose a source', [
      { text: 'Camera', onPress: () => pickPhoto('camera') },
      { text: 'Photo Library', onPress: () => pickPhoto('library') },
      { text: 'Remove Photo', style: 'destructive', onPress: () => setPhotoUri(null) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function uploadPhoto(uri: string) {
    setUploading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not signed in');

      // Read the image as base64
      const response = await fetch(uri);
      const blob = await response.blob();
      const arrayBuffer = await blob.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);

      const ext = uri.split('.').pop()?.toLowerCase() ?? 'jpg';
      const fileName = `${session.user.id}/avatar.${ext}`;
      const contentType = ext === 'png' ? 'image/png' : 'image/jpeg';

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, uint8Array, {
          contentType,
          upsert: true,
        });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);

      setPhotoUri(publicUrl);
    } catch (e: any) {
      Alert.alert('Upload failed', e.message ?? 'Could not upload photo.');
    } finally {
      setUploading(false);
    }
  }

  // ── Save ────────────────────────────────────────────────────────────────────

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please enter a display name.');
      return;
    }
    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not signed in');

      // Store photo URL if set, otherwise store chosen color
      const avatarValue = photoUri ?? avatarColor;

      const { error } = await supabase.from('users').update({
        display_name: name.trim(),
        timezone,
        avatar_url: avatarValue,
        updated_at: new Date().toISOString(),
      }).eq('id', session.user.id);

      if (error) throw new Error(error.message);

      onSaved(name.trim(), timezone, avatarColor, photoUri);
      onClose();
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  const isPhoto = photoUri && photoUri.startsWith('http');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={em.backdrop} onPress={onClose} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={em.kav}
      >
        <View style={[em.sheet, { backgroundColor: C.surface, paddingBottom: insets.bottom + Spacing.base }]}>
          <View style={[em.handle, { backgroundColor: C.surfaceBorder }]} />

          {/* Header */}
          <View style={em.header}>
            <Pressable onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={22} color={C.textSecondary} />
            </Pressable>
            <Text style={[em.title, { color: C.textPrimary }]}>Edit Profile</Text>
            <TouchableOpacity onPress={handleSave} disabled={saving || uploading || !name.trim()}>
              {saving
                ? <ActivityIndicator color={C.orange} size="small" />
                : <Text style={[em.saveBtn, (!name.trim() || uploading) && { color: C.textMuted }]}>Save</Text>
              }
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={em.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* ── Avatar section ── */}
            <View style={em.avatarSection}>
              <Pressable onPress={showPhotoPicker} style={em.avatarTouchable}>
                {uploading ? (
                  <View style={[em.avatarPreview, { backgroundColor: C.surfaceAlt }]}>
                    <ActivityIndicator color={C.orange} size="large" />
                  </View>
                ) : isPhoto ? (
                  <Image source={{ uri: photoUri! }} style={em.avatarPhoto} />
                ) : (
                  <View style={[em.avatarPreview, { backgroundColor: avatarColor, shadowColor: avatarColor }]}>
                    <Text style={em.avatarInitial}>
                      {name.trim().charAt(0).toUpperCase() || '?'}
                    </Text>
                  </View>
                )}
                {/* Camera badge */}
                <View style={[em.cameraBadge, { backgroundColor: C.orange }]}>
                  <Ionicons name="camera" size={12} color="#fff" />
                </View>
              </Pressable>

              <Text style={[em.avatarHint, { color: C.textMuted }]}>
                Tap to change photo
              </Text>

              {/* Color picker — only shown when no photo */}
              {!isPhoto && (
                <>
                  <Text style={[em.colorLabel, { color: C.textSecondary }]}>Or pick a color</Text>
                  <View style={em.colorRow}>
                    {AVATAR_COLORS.map((color) => (
                      <Pressable
                        key={color}
                        style={[
                          em.colorSwatch,
                          { backgroundColor: color },
                          avatarColor === color && em.colorSwatchSelected,
                        ]}
                        onPress={() => setAvatarColor(color)}
                      >
                        {avatarColor === color && (
                          <Ionicons name="checkmark" size={14} color="#fff" />
                        )}
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              {/* Remove photo button */}
              {isPhoto && (
                <Pressable
                  onPress={() => setPhotoUri(null)}
                  style={[em.removePhotoBtn, { borderColor: C.error + '55' }]}
                >
                  <Ionicons name="trash-outline" size={14} color={C.error} />
                  <Text style={[em.removePhotoText, { color: C.error }]}>Remove photo</Text>
                </Pressable>
              )}
            </View>

            {/* ── Display name ── */}
            <View style={em.field}>
              <Text style={[em.fieldLabel, { color: C.textSecondary }]}>Display Name</Text>
              <View style={[em.inputWrap, { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder }]}>
                <Ionicons name="person-outline" size={18} color={C.textMuted} style={{ marginRight: Spacing.sm }} />
                <TextInput
                  style={[em.input, { color: C.textPrimary }]}
                  value={name}
                  onChangeText={setName}
                  placeholder="Your name"
                  placeholderTextColor={C.textMuted}
                  autoCapitalize="words"
                  maxLength={50}
                />
                {name.length > 0 && (
                  <Pressable onPress={() => setName('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={18} color={C.textMuted} />
                  </Pressable>
                )}
              </View>
              <Text style={[em.charCount, { color: C.textMuted }]}>{name.length}/50</Text>
            </View>

            {/* ── Timezone ── */}
            <View style={em.field}>
              <Text style={[em.fieldLabel, { color: C.textSecondary }]}>Timezone</Text>
              <Pressable
                style={[em.inputWrap, { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder }]}
                onPress={() => setShowTzPicker(!showTzPicker)}
              >
                <Ionicons name="time-outline" size={18} color={C.textMuted} style={{ marginRight: Spacing.sm }} />
                <Text style={[em.tzValue, { color: C.textPrimary }]}>{timezone}</Text>
                <Ionicons name={showTzPicker ? 'chevron-up' : 'chevron-down'} size={16} color={C.textMuted} />
              </Pressable>

              {showTzPicker && (
                <View style={[em.tzList, { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder }]}>
                  <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled>
                    {TIMEZONES.map((tz) => (
                      <Pressable
                        key={tz}
                        style={[
                          em.tzItem,
                          { borderBottomColor: C.surfaceBorder },
                          timezone === tz && { backgroundColor: C.orange + '18' },
                        ]}
                        onPress={() => { setTimezone(tz); setShowTzPicker(false); }}
                      >
                        <Text style={[em.tzItemText, { color: timezone === tz ? C.orange : C.textSecondary }]}>
                          {tz}
                        </Text>
                        {timezone === tz && <Ionicons name="checkmark" size={16} color={C.orange} />}
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
            </View>

            {/* Display name */}
            <View style={em.field}>
              <Text style={[em.fieldLabel, { color: C.textSecondary }]}>Display Name</Text>
              <View style={[em.inputWrap, { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder }]}>
                <Ionicons name="person-outline" size={18} color={C.textMuted} style={{ marginRight: Spacing.sm }} />
                <TextInput
                  style={[em.input, { color: C.textPrimary }]}
                  value={name}
                  onChangeText={setName}
                  placeholder="Your name"
                  placeholderTextColor={C.textMuted}
                  autoCapitalize="words"
                  maxLength={50}
                  autoFocus
                />
                {name.length > 0 && (
                  <Pressable onPress={() => setName('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={18} color={C.textMuted} />
                  </Pressable>
                )}
              </View>
              <Text style={[em.charCount, { color: C.textMuted }]}>{name.length}/50</Text>
            </View>

            {/* Timezone */}
            <View style={em.field}>
              <Text style={[em.fieldLabel, { color: C.textSecondary }]}>Timezone</Text>
              <Pressable
                style={[em.inputWrap, { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder }]}
                onPress={() => setShowTzPicker(!showTzPicker)}
              >
                <Ionicons name="time-outline" size={18} color={C.textMuted} style={{ marginRight: Spacing.sm }} />
                <Text style={[em.tzValue, { color: C.textPrimary }]}>{timezone}</Text>
                <Ionicons name={showTzPicker ? 'chevron-up' : 'chevron-down'} size={16} color={C.textMuted} />
              </Pressable>

              {showTzPicker && (
                <View style={[em.tzList, { backgroundColor: C.surfaceAlt, borderColor: C.surfaceBorder }]}>
                  <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled>
                    {TIMEZONES.map((tz) => (
                      <Pressable
                        key={tz}
                        style={[
                          em.tzItem,
                          { borderBottomColor: C.surfaceBorder },
                          timezone === tz && { backgroundColor: C.orange + '18' },
                        ]}
                        onPress={() => { setTimezone(tz); setShowTzPicker(false); }}
                      >
                        <Text style={[em.tzItemText, { color: timezone === tz ? C.orange : C.textSecondary }]}>
                          {tz}
                        </Text>
                        {timezone === tz && (
                          <Ionicons name="checkmark" size={16} color={C.orange} />
                        )}
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const em = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  kav: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl,
    paddingHorizontal: Spacing.base, paddingTop: Spacing.sm,
    borderTopWidth: 1, borderColor: Colors.surfaceBorder,
  },
  handle: { width: 40, height: 4, borderRadius: Radius.full, alignSelf: 'center', marginBottom: Spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.base },
  title: { fontSize: Typography.base, fontWeight: '700' },
  saveBtn: { color: Colors.orange, fontSize: Typography.base, fontWeight: '700' },
  content: { gap: Spacing.lg, paddingBottom: Spacing.base },

  // Avatar
  avatarSection: { alignItems: 'center', gap: Spacing.sm },
  avatarTouchable: { position: 'relative' },
  avatarPreview: {
    width: 88, height: 88, borderRadius: 44,
    alignItems: 'center', justifyContent: 'center',
    shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 16, elevation: 8,
  },
  avatarPhoto: {
    width: 88, height: 88, borderRadius: 44,
  },
  avatarInitial: { color: '#fff', fontSize: 36, fontWeight: '800' },
  cameraBadge: {
    position: 'absolute', bottom: 2, right: 2,
    width: 26, height: 26, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.surface,
  },
  avatarHint: { fontSize: Typography.xs },
  colorLabel: { fontSize: Typography.xs, fontWeight: '500' },
  colorRow: { flexDirection: 'row', gap: Spacing.md, flexWrap: 'wrap', justifyContent: 'center' },
  colorSwatch: {
    width: 32, height: 32, borderRadius: Radius.full,
    alignItems: 'center', justifyContent: 'center',
  },
  colorSwatchSelected: { borderWidth: 2.5, borderColor: '#fff' },
  removePhotoBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    borderRadius: Radius.full, borderWidth: 1,
  },
  removePhotoText: { fontSize: Typography.xs, fontWeight: '500' },

  // Fields
  field: { gap: Spacing.sm },
  fieldLabel: { fontSize: Typography.sm, fontWeight: '600' },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: Radius.md, paddingHorizontal: Spacing.md,
    height: 48, borderWidth: 1,
  },
  input: { flex: 1, fontSize: Typography.base },
  charCount: { fontSize: Typography.xs, textAlign: 'right' },

  // Timezone
  tzValue: { flex: 1, fontSize: Typography.base },
  tzList: { borderRadius: Radius.md, borderWidth: 1, marginTop: Spacing.xs, overflow: 'hidden' },
  tzItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderBottomWidth: 1,
  },
  tzItemText: { fontSize: Typography.sm },
});

// ─── Helper components ────────────────────────────────────────────────────────

function SectionHeader({ title }: { title: string }) {
  const { colors: C } = useTheme();
  return (
    <Text style={[sh.label, { color: C.textMuted }]}>{title}</Text>
  );
}
const sh = StyleSheet.create({
  label: {
    fontSize: Typography.xs, fontWeight: '600',
    textTransform: 'uppercase', letterSpacing: 0.8,
    marginBottom: Spacing.xs, marginTop: Spacing.base,
  },
});

function SettingRow({
  icon, iconColor, label, value, onPress, right,
}: {
  icon: string; iconColor: string; label: string;
  value?: string; onPress?: () => void; right?: React.ReactNode;
}) {
  const { colors: C } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [sr.wrap, { backgroundColor: C.surface, borderColor: C.surfaceBorder }, pressed && { opacity: 0.7 }]}
      onPress={onPress}
    >
      <View style={[sr.iconBox, { backgroundColor: iconColor + '22' }]}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <Text style={[sr.label, { color: C.textPrimary }]}>{label}</Text>
      <View style={sr.right}>
        {value ? <Text style={[sr.value, { color: C.textSecondary }]}>{value}</Text> : null}
        {right ?? (onPress ? <Ionicons name="chevron-forward" size={16} color={C.textMuted} /> : null)}
      </View>
    </Pressable>
  );
}
const sr = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.md, borderWidth: 1 },
  iconBox: { width: 36, height: 36, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, fontSize: Typography.base },
  right: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  value: { fontSize: Typography.sm },
});

function PlanBadge({ plan }: { plan: 'free' | 'pro' }) {
  const { colors: C } = useTheme();
  const isPro = plan === 'pro';
  return (
    <View style={[pb.badge, { backgroundColor: isPro ? C.orange + '22' : C.surfaceAlt, borderColor: isPro ? C.orange + '55' : C.surfaceBorder }]}>
      {isPro && <Ionicons name="star" size={11} color={C.orange} />}
      <Text style={[pb.text, { color: isPro ? C.orange : C.textSecondary }]}>{isPro ? 'Pro' : 'Free'}</Text>
    </View>
  );
}
const pb = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 10, paddingVertical: 3, borderRadius: Radius.full, borderWidth: 1 },
  text: { fontSize: Typography.xs, fontWeight: '600' },
});

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, loading, refresh } = useUser();
  const { colors: C, isDark, toggle: toggleTheme } = useTheme();
  const [notifHabits, setNotifHabits] = useState(true);
  const [notifTasks, setNotifTasks] = useState(true);
  const [notifStreak, setNotifStreak] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // ── Notification handlers ──────────────────────────────────────────────────

  const rescheduleHabits = useCallback(async (enabled: boolean) => {
    if (!enabled) { await scheduleHabitReminders([]); return; }
    const granted = await requestPermission();
    if (!granted) { setNotifHabits(false); return; }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const { data } = await supabase.from('habits').select('id,title,schedule_type,weekdays,reminder_times')
      .eq('user_id', session.user.id).is('archived_at', null).eq('kind', 'habit');
    if (data) await scheduleHabitReminders(data as any);
  }, []);

  const rescheduleTasks = useCallback(async (enabled: boolean) => {
    if (!enabled) { await scheduleTaskAlerts([]); return; }
    const granted = await requestPermission();
    if (!granted) { setNotifTasks(false); return; }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const { data } = await supabase.from('habits').select('id,title,due_date')
      .eq('user_id', session.user.id).is('archived_at', null).eq('kind', 'task');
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

  async function handleSignOut() {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out', style: 'destructive',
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
        <View style={styles.center}>
          <ActivityIndicator color={C.orange} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const plan = user.plan;
  // avatarUrl can be a hex color OR a full https:// photo URL
  const isPhoto = user.avatarUrl?.startsWith('http');
  const avatarColor = (!isPhoto && user.avatarUrl?.startsWith('#')) ? user.avatarUrl : C.orange;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: C.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Avatar + name ── */}
        <View style={styles.hero}>
          <Pressable onPress={() => setShowEditModal(true)} style={styles.avatarWrap}>
            <View style={[styles.avatarRing, { borderColor: isPhoto ? C.orange + '55' : avatarColor + '88' }]}>
              {isPhoto ? (
                <Image
                  source={{ uri: user.avatarUrl! }}
                  style={styles.avatarPhoto}
                />
              ) : (
                <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
                  <Text style={styles.avatarInitial}>
                    {user.displayName.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
            </View>
            <View style={[styles.editBadge, { backgroundColor: C.orange, borderColor: C.bg }]}>
              <Ionicons name="pencil" size={10} color="#fff" />
            </View>
          </Pressable>

          <View style={styles.heroName}>
            <Text style={[styles.name, { color: C.textPrimary }]}>{user.displayName}</Text>
            <Text style={[styles.email, { color: C.textSecondary }]}>{user.email}</Text>
            <Text style={[styles.timezone, { color: C.textMuted }]}>{user.timezone}</Text>
          </View>
          <PlanBadge plan={plan} />
        </View>

        {/* ── Level card ── */}
        <View style={[styles.levelCard, { backgroundColor: C.surface, borderColor: C.surfaceBorder }]}>
          <View style={styles.levelRow}>
            <View style={[styles.levelIcon, { backgroundColor: '#8B5CF622' }]}>
              <Ionicons name="star" size={22} color="#8B5CF6" />
            </View>
            <View style={styles.levelInfo}>
              <Text style={[styles.levelTitle, { color: C.textPrimary }]}>Level {user.level}</Text>
              <Text style={[styles.levelSub, { color: C.textSecondary }]}>
                {user.totalXp.toLocaleString()} / {user.xpForNextLevel.toLocaleString()} XP
              </Text>
            </View>
            <Text style={styles.levelNum}>{user.level}</Text>
          </View>
          <View style={[styles.xpBg, { backgroundColor: C.surfaceAlt }]}>
            <View style={[styles.xpFill, { width: `${user.xpProgress * 100}%` }]} />
          </View>
          <Text style={[styles.xpHint, { color: C.textMuted }]}>
            {(user.xpForNextLevel - user.totalXp).toLocaleString()} XP to Level {user.level + 1}
          </Text>
        </View>

        {/* ── Upgrade banner ── */}
        {plan === 'free' && (
          <TouchableOpacity
            style={[styles.upgradeBanner, { backgroundColor: C.orange + '15', borderColor: C.orange + '44' }]}
            onPress={() => router.push('/billing')}
            activeOpacity={0.85}
          >
            <View style={styles.upgradeLeft}>
              <Ionicons name="star" size={20} color={C.orange} />
              <View>
                <Text style={[styles.upgradeTitle, { color: C.orange }]}>Upgrade to Pro</Text>
                <Text style={[styles.upgradeSub, { color: C.textSecondary }]}>
                  Unlimited habits · custom palettes · Pro badge
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.orange} />
          </TouchableOpacity>
        )}

        {/* ── Account ── */}
        <SectionHeader title="Account" />
        <View style={styles.section}>
          <SettingRow
            icon="person-outline" iconColor="#6366F1"
            label="Edit Profile"
            value={user.displayName}
            onPress={() => setShowEditModal(true)}
          />
          <SettingRow
            icon="shield-checkmark-outline" iconColor="#22C55E"
            label="Plan"
            value={plan === 'pro' ? 'Pro' : 'Free'}
            onPress={() => router.push('/billing')}
          />
          <SettingRow
            icon="time-outline" iconColor="#3B82F6"
            label="Timezone"
            value={user.timezone}
            onPress={() => setShowEditModal(true)}
          />
        </View>

        {/* ── Notifications ── */}
        <SectionHeader title="Notifications" />
        <View style={styles.section}>
          <SettingRow
            icon="notifications-outline" iconColor={C.orange}
            label="Habit Reminders"
            right={
              <Switch
                value={notifHabits}
                onValueChange={(v) => { setNotifHabits(v); rescheduleHabits(v); }}
                trackColor={{ false: C.surfaceBorder, true: C.orange + '88' }}
                thumbColor={notifHabits ? C.orange : C.textMuted}
              />
            }
          />
          <SettingRow
            icon="checkbox-outline" iconColor="#F59E0B"
            label="Task Due Alerts"
            right={
              <Switch
                value={notifTasks}
                onValueChange={(v) => { setNotifTasks(v); rescheduleTasks(v); }}
                trackColor={{ false: C.surfaceBorder, true: C.orange + '88' }}
                thumbColor={notifTasks ? C.orange : C.textMuted}
              />
            }
          />
          <SettingRow
            icon="flame-outline" iconColor="#EF4444"
            label="Streak Reminders"
            right={
              <Switch
                value={notifStreak}
                onValueChange={handleStreakToggle}
                trackColor={{ false: C.surfaceBorder, true: C.orange + '88' }}
                thumbColor={notifStreak ? C.orange : C.textMuted}
              />
            }
          />
        </View>

        {/* ── Appearance ── */}
        <SectionHeader title="Appearance" />
        <View style={styles.section}>
          <SettingRow
            icon="color-palette-outline" iconColor="#8B5CF6"
            label="Theme"
            value={isDark ? 'Dark' : 'Light'}
            onPress={toggleTheme}
            right={
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ false: C.surfaceBorder, true: '#8B5CF688' }}
                thumbColor={isDark ? '#8B5CF6' : C.textMuted}
              />
            }
          />
        </View>

        {/* ── Data ── */}
        <SectionHeader title="Data" />
        <View style={styles.section}>
          <SettingRow
            icon="trash-outline" iconColor={C.error}
            label="Delete Account"
            onPress={() =>
              Alert.alert(
                'Delete Account',
                'This permanently deletes all your data and cannot be undone.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => {} },
                ]
              )
            }
          />
        </View>

        {/* ── Sign out ── */}
        <TouchableOpacity
          style={[styles.signOutBtn, { backgroundColor: C.error + '15', borderColor: C.error + '33' }]}
          onPress={handleSignOut}
          activeOpacity={0.85}
          disabled={signingOut}
        >
          <Ionicons name="log-out-outline" size={18} color={C.error} />
          <Text style={[styles.signOutText, { color: C.error }]}>
            {signingOut ? 'Signing out…' : 'Sign Out'}
          </Text>
        </TouchableOpacity>

        <Text style={[styles.version, { color: C.textMuted }]}>HabitTracker v1.0.0</Text>
      </ScrollView>

      {/* ── Edit Profile Modal ── */}
      <EditProfileModal
        visible={showEditModal}
        onClose={() => setShowEditModal(false)}
        initialName={user.displayName}
        initialTimezone={user.timezone}
        initialAvatarColor={avatarColor}
        initialPhotoUrl={isPhoto ? user.avatarUrl : null}
        onSaved={async () => { await refresh(); }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm },

  // Hero
  hero: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.base },
  avatarWrap: { position: 'relative' },
  avatarRing: { width: 68, height: 68, borderRadius: Radius.full, padding: 3, borderWidth: 2.5 },
  avatar: { flex: 1, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: '#fff', fontSize: 26, fontWeight: '800' },
  avatarPhoto: { width: 62, height: 62, borderRadius: 31 },
  editBadge: {
    position: 'absolute', bottom: 0, right: 0,
    width: 20, height: 20, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1,
  },
  heroName: { flex: 1, gap: 2 },
  name: { fontSize: Typography.md, fontWeight: '700' },
  email: { fontSize: Typography.xs },
  timezone: { fontSize: Typography.xs },

  // Level card
  levelCard: { borderRadius: Radius.xl, padding: Spacing.base, gap: Spacing.sm, borderWidth: 1, marginBottom: Spacing.sm, ...Shadow.card },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  levelIcon: { width: 44, height: 44, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  levelInfo: { flex: 1 },
  levelTitle: { fontSize: Typography.base, fontWeight: '700' },
  levelSub: { fontSize: Typography.xs, marginTop: 2 },
  levelNum: { color: '#8B5CF6', fontSize: Typography['2xl'], fontWeight: '800' },
  xpBg: { height: 6, borderRadius: Radius.full, overflow: 'hidden' },
  xpFill: { height: '100%', backgroundColor: '#8B5CF6', borderRadius: Radius.full },
  xpHint: { fontSize: Typography.xs, textAlign: 'right' },

  // Upgrade
  upgradeBanner: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.xl, padding: Spacing.base, borderWidth: 1, marginBottom: Spacing.sm, gap: Spacing.sm },
  upgradeLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  upgradeTitle: { fontSize: Typography.base, fontWeight: '700' },
  upgradeSub: { fontSize: Typography.xs, marginTop: 2 },

  // Settings
  section: { gap: Spacing.xs },

  // Sign out
  signOutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, borderRadius: Radius.full, height: 50, borderWidth: 1, marginTop: Spacing.base },
  signOutText: { fontSize: Typography.base, fontWeight: '600' },
  version: { fontSize: Typography.xs, textAlign: 'center', marginTop: Spacing.xl, marginBottom: Spacing.xl },
});
