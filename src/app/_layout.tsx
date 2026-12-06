import '@/global.css';

import { DarkTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DialogHost } from '@/components/Dialog';
import { syncReminders } from '@/lib/notifications';
import { checkPro, initPurchases } from '@/lib/purchases';
import { startSync } from '@/lib/sync';
import { useAuth } from '@/store/useAuth';
import { useStore } from '@/store/useStore';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, text: colors.text, border: colors.border, primary: colors.accent },
};

export default function RootLayout() {
  const storeHydrated = useStore((s) => s.hydrated);
  const authReady = useAuth((s) => s.ready);
  const hydrated = storeHydrated && authReady;
  const onboarded = useStore((s) => s.onboarded);
  const protocols = useStore((s) => s.protocols);
  const remindersEnabled = useStore((s) => s.profile.remindersEnabled);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    useAuth.getState().init();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    SplashScreen.hideAsync();
    startSync();
    initPurchases()
      .then(checkPro)
      .then((pro) => {
        if (pro !== null) useStore.getState().setPro(pro);
      })
      .catch(() => {});
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const inOnboarding = segments[0] === 'onboarding';
    const inPaywall = segments[0] === 'paywall';
    const inAuth = segments[0] === 'auth' || segments[0] === 'legal';
    if (!onboarded && !inOnboarding && !inPaywall && !inAuth) router.replace('/onboarding');
  }, [hydrated, onboarded, segments, router]);

  useEffect(() => {
    if (hydrated) syncReminders(protocols, remindersEnabled).catch(() => {});
  }, [hydrated, protocols, remindersEnabled]);

  if (!hydrated) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: colors.bg },
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="paywall" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="protocol/new" options={{ title: 'New protocol', presentation: 'modal' }} />
          <Stack.Screen name="protocol/[id]" options={{ title: '' }} />
          <Stack.Screen name="log-dose" options={{ title: 'Log dose', presentation: 'formSheet', sheetAllowedDetents: [0.75, 1], sheetGrabberVisible: true }} />
          <Stack.Screen name="supply" options={{ title: 'Supply' }} />
          <Stack.Screen name="library/index" options={{ title: 'Library' }} />
          <Stack.Screen name="library/[id]" options={{ title: '' }} />
          <Stack.Screen name="post/new" options={{ title: 'Share progress', presentation: 'modal' }} />
          <Stack.Screen name="post/[id]" options={{ title: 'Post' }} />
          <Stack.Screen name="auth/index" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="auth/email" options={{ title: '', presentation: 'modal' }} />
          <Stack.Screen name="account" options={{ title: 'Account' }} />
          <Stack.Screen name="user/[id]" options={{ title: '' }} />
          <Stack.Screen name="activity" options={{ title: 'Activity' }} />
          <Stack.Screen name="blocked" options={{ title: 'Blocked accounts' }} />
          <Stack.Screen name="check-in" options={{ title: 'Check-in', presentation: 'formSheet', sheetAllowedDetents: [0.8, 1], sheetGrabberVisible: true }} />
        </Stack>
        <DialogHost />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
