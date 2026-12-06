import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Radius, Spacing } from '../../constants/theme';
import { useTheme } from '../../lib/ThemeContext';
import { signUp } from '../../lib/supabase';

export default function SignUpScreen() {
  const { colors: Colors } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  // Theme color overrides layered on top of the static StyleSheet
  const t = {
    root: { backgroundColor: Colors.bg },
    title: { color: Colors.textPrimary },
    subtitle: { color: Colors.textSecondary },
    inputLabel: { color: Colors.textSecondary },
    inputWrap: { backgroundColor: Colors.surface, borderColor: Colors.surfaceBorder },
    input: { color: Colors.textPrimary },
    primaryBtnText: { color: Colors.white },
    switchText: { color: Colors.textSecondary },
    switchAccent: { color: Colors.orange },
    terms: { color: Colors.textMuted },
  };

  async function handleSignUp() {
    if (!name.trim() || !email.trim() || !password) return;
    if (password.length < 6) {
      Alert.alert('Weak password', 'Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const result = await signUp(email.trim(), password, name.trim());
      // If email confirmation is required, session will be null
      if (!result.session) {
        Alert.alert(
          'Check your email',
          `We sent a confirmation link to ${email.trim()}. Click it then come back to sign in.`,
          [{ text: 'OK', onPress: () => router.replace('/(auth)/sign-in') }]
        );
        return;
      }
      router.replace('/(tabs)/today');
    } catch (e: any) {
      Alert.alert('Sign Up Failed', e.message ?? 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={[styles.root, t.root]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
        </Pressable>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.emoji}>✨</Text>
            <Text style={[styles.title, t.title]}>Create account</Text>
            <Text style={[styles.subtitle, t.subtitle]}>Start building better habits today</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, t.inputLabel]}>Display Name</Text>
              <View style={[styles.inputWrap, t.inputWrap]}>
                <Ionicons name="person-outline" size={18} color={Colors.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, t.input]}
                  value={name}
                  onChangeText={setName}
                  placeholder="Your name"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="words"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, t.inputLabel]}>Email</Text>
              <View style={[styles.inputWrap, t.inputWrap]}>
                <Ionicons name="mail-outline" size={18} color={Colors.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, t.input]}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, t.inputLabel]}>Password</Text>
              <View style={[styles.inputWrap, t.inputWrap]}>
                <Ionicons name="lock-closed-outline" size={18} color={Colors.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, t.input]}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Min. 6 characters"
                  placeholderTextColor={Colors.textMuted}
                  secureTextEntry={!showPw}
                  autoCapitalize="none"
                />
                <Pressable onPress={() => setShowPw(!showPw)} hitSlop={8}>
                  <Ionicons
                    name={showPw ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={Colors.textMuted}
                  />
                </Pressable>
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
            onPress={handleSignUp}
            activeOpacity={0.85}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color={Colors.white} />
              : <Text style={[styles.primaryBtnText, t.primaryBtnText]}>Create Account</Text>
            }
          </TouchableOpacity>

          <Pressable
            style={styles.switchLink}
            onPress={() => router.replace('/(auth)/sign-in')}
          >
            <Text style={[styles.switchText, t.switchText]}>
              Already have an account?{' '}
              <Text style={[styles.switchAccent, t.switchAccent]}>Sign in</Text>
            </Text>
          </Pressable>

          <Text style={[styles.terms, t.terms]}>
            By continuing you agree to our Terms of Service and Privacy Policy.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  kav: { flex: 1 },
  scroll: { flex: 1 },
  back: { padding: Spacing.base, alignSelf: 'flex-start' },
  content: { paddingHorizontal: Spacing['2xl'], paddingBottom: Spacing['3xl'] },
  header: { alignItems: 'center', marginBottom: Spacing['2xl'], gap: Spacing.sm },
  emoji: { fontSize: 40 },
  title: { color: Colors.textPrimary, fontSize: Typography['2xl'], fontWeight: '700' },
  subtitle: { color: Colors.textSecondary, fontSize: Typography.sm },
  form: { gap: Spacing.base, marginBottom: Spacing.lg },
  inputGroup: { gap: Spacing.xs },
  inputLabel: { color: Colors.textSecondary, fontSize: Typography.sm, fontWeight: '500' },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, borderWidth: 1,
    borderColor: Colors.surfaceBorder, height: 48,
  },
  inputIcon: { marginRight: Spacing.sm },
  input: { flex: 1, color: Colors.textPrimary, fontSize: Typography.base },
  primaryBtn: {
    backgroundColor: Colors.orange, borderRadius: Radius.full,
    height: 52, alignItems: 'center', justifyContent: 'center',
  },
  primaryBtnText: { color: Colors.white, fontSize: Typography.base, fontWeight: '700' },
  switchLink: { alignItems: 'center', marginTop: Spacing.xl },
  switchText: { color: Colors.textSecondary, fontSize: Typography.sm },
  switchAccent: { color: Colors.orange, fontWeight: '600' },
  terms: {
    color: Colors.textMuted, fontSize: Typography.xs,
    textAlign: 'center', marginTop: Spacing.xl, lineHeight: 18,
  },
});
