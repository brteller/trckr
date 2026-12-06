import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/components/Dialog';
import { Button, Field, Segmented, Text } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/store/useAuth';
import { useStore } from '@/store/useStore';
import { colors, space } from '@/theme/tokens';

type Mode = 'signup' | 'login' | 'forgot';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EmailAuth() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const localName = useStore((s) => s.profile.name);
  const [mode, setMode] = useState<Mode>(params.mode === 'login' ? 'login' : 'signup');
  const [name, setName] = useState(localName);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const validate = () => {
    const e: Record<string, string> = {};
    if (mode === 'signup' && !name.trim()) e.name = 'Add your first name.';
    if (!EMAIL.test(email.trim())) e.email = 'Enter a valid email.';
    if (mode !== 'forgot' && password.length < (mode === 'signup' ? 8 : 1)) e.password = mode === 'signup' ? 'Use at least 8 characters.' : 'Enter your password.';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async () => {
    if (!validate()) return;
    setBusy(true);
    try {
      const auth = useAuth.getState();
      if (mode === 'forgot') {
        const msg = await auth.forgot(email.trim());
        showAlert('Check your inbox', msg);
        setMode('login');
        return;
      }
      if (mode === 'signup') await auth.register(name.trim(), email.trim(), password);
      else await auth.login(email.trim(), password);
      if (router.canDismiss()) router.dismissAll();
      else router.replace('/');
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fields).length) {
        setErrors(Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, v[0]])));
      } else {
        showAlert('Something went wrong', e instanceof Error ? e.message : 'Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'signup' ? 'Create your account' : mode === 'login' ? 'Welcome back' : 'Reset your password';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text variant="title">{title}</Text>
          {mode !== 'forgot' ? (
            <Segmented
              options={[
                { label: 'Sign up', value: 'signup' as Mode },
                { label: 'Sign in', value: 'login' as Mode },
              ]}
              value={mode}
              onChange={(m) => {
                setMode(m);
                setErrors({});
              }}
            />
          ) : (
            <Text color={colors.textSecondary}>Enter the email on your account and we’ll send you a reset link.</Text>
          )}

          {mode === 'signup' ? <Field label="First name" value={name} onChangeText={setName} autoComplete="given-name" textContentType="givenName" error={errors.name} returnKeyType="next" /> : null}
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            textContentType={mode === 'signup' ? 'username' : 'emailAddress'}
            error={errors.email}
            returnKeyType="next"
          />
          {mode !== 'forgot' ? (
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              textContentType={mode === 'signup' ? 'newPassword' : 'password'}
              error={errors.password}
              hint={mode === 'signup' ? 'At least 8 characters.' : undefined}
              onSubmitEditing={submit}
              returnKeyType="go"
            />
          ) : null}

          <Button title={mode === 'signup' ? 'Create account' : mode === 'login' ? 'Sign in' : 'Send reset link'} loading={busy} onPress={submit} style={{ marginTop: space.sm }} />

          <View style={{ alignItems: 'center', gap: space.md }}>
            {mode === 'login' ? (
              <Pressable onPress={() => setMode('forgot')} hitSlop={8}>
                <Text color={colors.textSecondary}>Forgot password?</Text>
              </Pressable>
            ) : null}
            {mode === 'forgot' ? (
              <Pressable onPress={() => setMode('login')} hitSlop={8}>
                <Text color={colors.textSecondary}>Back to sign in</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.xl, gap: space.lg, maxWidth: 480, width: '100%', alignSelf: 'center' },
});
