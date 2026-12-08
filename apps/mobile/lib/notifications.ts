/**
 * Notification manager for HabitTracker.
 * Handles permission requests, scheduling habit reminders,
 * task due alerts, and streak reminders.
 *
 * Uses expo-notifications (local only — no push server needed).
 * iOS caps pending notifications at 64, so we use a 14-day rolling window.
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform, Linking, Alert } from 'react-native';

// ─── Notification handler (foreground) ───────────────────────────────────────

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// ─── Android channel ──────────────────────────────────────────────────────────

export async function setupAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('reminders', {
    name: 'Habit Reminders',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
  });
}

// ─── Permission ───────────────────────────────────────────────────────────────

export async function requestPermission(): Promise<boolean> {
  if (!Device.isDevice) {
    // Simulators can't receive notifications
    return false;
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync();
  if (status === 'granted') return true;

  // Denied — show inline explanation
  Alert.alert(
    'Notifications Disabled',
    'Enable notifications in Settings to receive habit reminders.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Open Settings',
        onPress: () => Linking.openSettings(),
      },
    ]
  );
  return false;
}

export async function hasPermission(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface HabitForNotif {
  id: string;
  title: string;
  schedule_type: 'daily' | 'weekdays';
  weekdays: number[];       // 0 = Sunday
  reminder_times: string[]; // "HH:MM"
}

interface TaskForNotif {
  id: string;
  title: string;
  due_date: string | null;  // "YYYY-MM-DD"
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseTime(hhmm: string): { hour: number; minute: number } | null {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return null;
  const hour = parseInt(parts[0], 10);
  const minute = parseInt(parts[1], 10);
  if (isNaN(hour) || isNaN(minute)) return null;
  return { hour, minute };
}

/** Returns the weekday numbers (0-6) on which a habit should fire. */
function scheduledWeekdays(habit: HabitForNotif): number[] {
  if (habit.schedule_type === 'daily') {
    return [0, 1, 2, 3, 4, 5, 6];
  }
  return habit.weekdays ?? [];
}

// ─── Schedule habit reminders ─────────────────────────────────────────────────

/**
 * Cancel all existing habit reminders and re-schedule them.
 * Call this whenever habits change (create, edit, archive).
 * Uses a 14-day rolling window to stay under iOS's 64-notification limit.
 */
export async function scheduleHabitReminders(habits: HabitForNotif[]) {
  const allowed = await hasPermission();
  if (!allowed) return;

  // Cancel existing habit reminders
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    if (n.content.data?.type === 'habit_reminder') {
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
  }

  const now = new Date();

  for (const habit of habits) {
    if (!habit.reminder_times || habit.reminder_times.length === 0) continue;
    const weekdays = scheduledWeekdays(habit);

    for (const timeStr of habit.reminder_times) {
      const time = parseTime(timeStr);
      if (!time) continue;

      // Schedule for each matching day in the next 14 days
      for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
        const date = new Date(now);
        date.setDate(date.getDate() + dayOffset);
        date.setHours(time.hour, time.minute, 0, 0);

        // Skip if already past
        if (date <= now) continue;

        // Skip if not a scheduled weekday
        if (!weekdays.includes(date.getDay())) continue;

        await Notifications.scheduleNotificationAsync({
          content: {
            title: `🔥 ${habit.title}`,
            body: "Time to build your streak! Check off today's habit.",
            data: { type: 'habit_reminder', habitId: habit.id },
            sound: 'default',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date,
            channelId: 'reminders',
          },
        });
      }
    }
  }
}

// ─── Schedule task due alerts ─────────────────────────────────────────────────

/**
 * Schedule a "due today" morning alert for each incomplete task.
 * Fires at 9:00 AM on the due date.
 */
export async function scheduleTaskAlerts(tasks: TaskForNotif[]) {
  const allowed = await hasPermission();
  if (!allowed) return;

  // Cancel existing task alerts
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    if (n.content.data?.type === 'task_due') {
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
  }

  const now = new Date();

  for (const task of tasks) {
    if (!task.due_date) continue;

    const dueDate = new Date(task.due_date + 'T09:00:00');
    if (dueDate <= now) continue;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `📋 Task due today`,
        body: task.title,
        data: { type: 'task_due', taskId: task.id },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: dueDate,
        channelId: 'reminders',
      },
    });
  }
}

// ─── Schedule streak reminder ─────────────────────────────────────────────────

/**
 * Schedule a daily 8:00 PM "don't break your streak" reminder.
 * Only active if the user has enabled streak reminders.
 */
export async function scheduleStreakReminder(enabled: boolean) {
  // Cancel existing streak reminders
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    if (n.content.data?.type === 'streak_reminder') {
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
  }

  if (!enabled) return;
  const allowed = await hasPermission();
  if (!allowed) return;

  const now = new Date();

  // Schedule for next 14 days at 8:00 PM
  for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
    const date = new Date(now);
    date.setDate(date.getDate() + dayOffset);
    date.setHours(20, 0, 0, 0);
    if (date <= now) continue;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "🔥 Don't break your streak!",
        body: "You haven't checked in today. Keep the fire going!",
        data: { type: 'streak_reminder' },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: 'reminders',
      },
    });
  }
}

// ─── Cancel all ───────────────────────────────────────────────────────────────

export async function cancelAllNotifications() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
