import { Ionicons } from '@expo/vector-icons';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Google from 'expo-auth-session/providers/google';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/brand';
import { showAlert } from '@/components/Dialog';
import { Button, Text } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { LEGAL } from '@/lib/crossPromo';
import { useAuth } from '@/store/useAuth';
import { colors, radius, space } from '@/theme/tokens';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE = {
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
};
const googleConfigured = Boolean(Platform.select({ ios: GOOGLE.iosClientId, android: GOOGLE.androidClientId, default: GOOGLE.webClientId }));

const PERKS: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: 'cloud-done', text: 'Back up every dose, weight and photo' },
  { icon: 'phone-portrait', text: 'Use Trckr on your phone and the web' },
  { icon: 'people', text: 'Share progress with the community' },
];

export default function AuthWelcome() {
  const router = useRouter();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => {});
  }, []);

  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const fail = (e: unknown) => showAlert('Couldn’t sign you in', e instanceof ApiError ? Object.values(e.fields)[0]?.[0] ?? e.message : 'Please try again.');

  const apple = async () => {
    try {
      setBusy('apple');
      const cred = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
      if (!cred.identityToken) throw new Error('No token');
      const name = cred.fullName ? AppleAuthentication.formatFullName(cred.fullName) : undefined;
      await useAuth.getState().apple(cred.identityToken, name || undefined);
      done();
    } catch (e) {
      if ((e as { code?: string }).code !== 'ERR_REQUEST_CANCELED') fail(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <LinearGradient colors={['rgba(110,242,192,0.16)', 'transparent']} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <View style={styles.top}>
        <Pressable onPress={done} hitSlop={12} accessibilityLabel="Close" style={styles.close}>
          <Ionicons name="close" size={24} color={colors.textSecondary} />
        </Pressable>
      </View>
      <View style={styles.body}>
        <LogoMark size={72} />
        <Text variant="title" center>
          {reason === 'community' ? 'Join the community' : 'Save your progress'}
        </Text>
        <Text color={colors.textSecondary} center style={{ maxWidth: 320 }}>
          {reason === 'community'
            ? 'Create a free account to post, like, comment and follow people on the same journey.'
            : 'A free account keeps your data safe and synced across your devices.'}
        </Text>
        <View style={{ gap: space.md, marginTop: space.lg, alignSelf: 'stretch' }}>
          {PERKS.map((p) => (
            <View key={p.text} style={styles.perk}>
              <Ionicons name={p.icon} size={18} color={colors.accent} />
              <Text color={colors.textSecondary}>{p.text}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        {appleAvailable ? (
          busy === 'apple' ? (
            <View style={[styles.apple, { alignItems: 'center', justifyContent: 'center' }]}>
              <ActivityIndicator color="#000" />
            </View>
          ) : (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={radius.md}
              style={styles.apple}
              onPress={apple}
            />
          )
        ) : null}
        {googleConfigured ? <GoogleButton busy={busy === 'google'} setBusy={setBusy} onDone={done} onError={fail} /> : null}
        <Button title="Continue with email" variant={appleAvailable || googleConfigured ? 'secondary' : 'primary'} icon="mail" onPress={() => router.push('/auth/email')} />
        <Text variant="caption" color={colors.textTertiary} center style={{ marginTop: space.sm }}>
          By continuing you agree to our{' '}
          <Text variant="caption" color={colors.textSecondary} onPress={() => WebBrowser.openBrowserAsync(LEGAL.terms)}>
            Terms
          </Text>{' '}
          and{' '}
          <Text variant="caption" color={colors.textSecondary} onPress={() => WebBrowser.openBrowserAsync(LEGAL.privacy)}>
            Privacy Policy
          </Text>
          .
        </Text>
      </View>
    </SafeAreaView>
  );
}

function GoogleButton({ busy, setBusy, onDone, onError }: { busy: boolean; setBusy: (b: 'google' | null) => void; onDone: () => void; onError: (e: unknown) => void }) {
  const [request, response, prompt] = Google.useIdTokenAuthRequest({
    iosClientId: GOOGLE.iosClientId,
    androidClientId: GOOGLE.androidClientId,
    webClientId: GOOGLE.webClientId,
  });

  useEffect(() => {
    if (response?.type !== 'success') {
      if (response) setBusy(null);
      return;
    }
    const idToken = response.params.id_token;
    useAuth
      .getState()
      .google(idToken)
      .then(onDone)
      .catch(onError)
      .finally(() => setBusy(null));
  }, [response, onDone, onError, setBusy]);

  return (
    <Button
      title="Continue with Google"
      variant="secondary"
      icon="logo-google"
      loading={busy}
      disabled={!request}
      onPress={() => {
        setBusy('google');
        prompt().catch(() => setBusy(null));
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: space.lg, paddingTop: space.sm },
  close: { padding: space.sm },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingHorizontal: space.xxl, maxWidth: 480, width: '100%', alignSelf: 'center' },
  perk: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.lg, borderWidth: 1, borderColor: colors.border },
  actions: { gap: space.md, padding: space.xl, paddingBottom: space.xxl, maxWidth: 480, width: '100%', alignSelf: 'center' },
  apple: { height: 54, width: '100%' },
});
