import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { UserProvider } from '../lib/UserContext';
import { ThemeProvider } from '../lib/ThemeContext';
import { setupAndroidChannel } from '../lib/notifications';
import { Colors } from '../constants/theme';

export default function RootLayout() {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Setup Android notification channel
    setupAndroidChannel();

    // Check existing session on mount
    supabase.auth.getSession().then(({ data }) => {
      setChecking(false);
      if (data.session) {
        router.replace('/(tabs)/today');
      } else {
        router.replace('/(auth)/onboarding');
      }
    });

    // Listen for auth changes (sign-in / sign-out)
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        router.replace('/(tabs)/today');
      }
      if (event === 'SIGNED_OUT') {
        router.replace('/(auth)/onboarding');
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  if (checking) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={Colors.orange} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <UserProvider>
          <StatusBar style="auto" backgroundColor="transparent" translucent />
          <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="habit" />
            <Stack.Screen name="billing" />
          </Stack>
        </UserProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
