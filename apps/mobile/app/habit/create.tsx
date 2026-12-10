import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { Colors } from '../../constants/theme';
import { useTheme } from '../../lib/ThemeContext';
import { HabitFormSheet, HabitFormValues } from '../../components/sheets/HabitFormSheet';
import { supabase, ensureUserProfile } from '../../lib/supabase';

export default function CreateHabitModal() {
  const { colors: C } = useTheme();
  const [saving, setSaving] = useState(false);

  async function handleSave(values: HabitFormValues) {
    if (saving) return;
    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not signed in');

      // Ensure profile row exists before inserting habit (fixes FK constraint)
      await ensureUserProfile(session);

      const { error } = await supabase.from('habits').insert({
        user_id:        session.user.id,
        title:          values.title,
        kind:           'habit',
        schedule_type:  values.scheduleType,
        weekdays:       values.weekdays,
        target_per_day: values.targetPerDay,
        is_core:        values.isCore,
        color:          values.color,
        icon:           values.icon,
      });

      if (error) {
        // Free plan limit comes back as a Postgres exception
        if (error.message.includes('FREE_HABIT_LIMIT')) {
          Alert.alert(
            'Free Plan Limit',
            'You can have 3 active habits on the free plan. Upgrade to Pro for unlimited.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Upgrade', onPress: () => router.replace('/billing') },
            ]
          );
        } else {
          Alert.alert('Error', error.message);
        }
        return;
      }

      router.back();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: C.bg + 'CC' }]}>
      <HabitFormSheet
        mode="create"
        onSave={handleSave}
        onClose={() => router.back()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
