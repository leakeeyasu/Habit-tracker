import { Stack } from 'expo-router';
import { Colors } from '../../constants/theme';

export default function HabitLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        presentation: 'modal',
        animation: 'slide_from_bottom',
        contentStyle: { backgroundColor: Colors.bg },
      }}
    />
  );
}
