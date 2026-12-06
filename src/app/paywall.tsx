import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/components/Dialog';
import { LogoMark } from '@/components/brand';
import { Badge, Button, Row, Text, tap, type IconName } from '@/components/ui';
import { LEGAL } from '@/lib/crossPromo';
import { getPlans, previewMode, purchase, restore, type Plan } from '@/lib/purchases';
import { useStore } from '@/store/useStore';
import { colors, gradients, radius, space } from '@/theme/tokens';

const FEATURES: { icon: IconName; title: string }[] = [
  { icon: 'flask', title: 'Unlimited protocols and stacks' },
  { icon: 'notifications', title: 'Dose reminders for every compound' },
  { icon: 'cube', title: 'Supply tracking and low-stock alerts' },
  { icon: 'pulse', title: 'Estimated active-level charts' },
  { icon: 'images', title: 'Progress photos and trend charts' },
  { icon: 'megaphone', title: 'Post to the community feed' },
];

export default function Paywall() {
  const router = useRouter();
  const { source } = useLocalSearchParams<{ source?: string }>();
  const setPro = useStore((s) => s.setPro);
  const exitOfferShown = useStore((s) => s.exitOfferShown);
  const markExitOfferShown = useStore((s) => s.markExitOfferShown);

  const [mode, setMode] = useState<'default' | 'exit'>('default');
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selected, setSelected] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [canClose, setCanClose] = useState(false);

  useEffect(() => {
    getPlans(mode).then((p) => {
      setPlans(p);
      setSelected(p[0]?.id ?? '');
    });
  }, [mode]);

  useEffect(() => {
    const t = setTimeout(() => setCanClose(true), 2500);
    return () => clearTimeout(t);
  }, []);

  const close = () => {
    if (mode === 'default' && !exitOfferShown) {
      markExitOfferShown();
      setMode('exit');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const plan = plans.find((p) => p.id === selected);

  const buy = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      const ok = await purchase(plan);
      if (ok) {
        setPro(true);
        tap('success');
        if (previewMode) showAlert('Preview mode', 'Pro unlocked locally. Real purchases run in a store build with RevenueCat keys set.');
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }
    } catch (e) {
      showAlert('Purchase failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const doRestore = async () => {
    setBusy(true);
    try {
      const ok = await restore();
      if (ok) {
        setPro(true);
        router.back();
      } else showAlert('Nothing to restore', 'We couldn’t find an active Trckr Pro subscription for this account.');
    } finally {
      setBusy(false);
    }
  };

  const cta = plan?.trialDays ? `Start ${plan.trialDays}-day free trial` : mode === 'exit' ? 'Claim offer' : 'Continue';

  return (
    <LinearGradient colors={mode === 'exit' ? ['#1D1830', '#0D0F16', colors.bg] : gradients.hero} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <Row style={styles.top}>
          <Pressable onPress={doRestore} hitSlop={12}>
            <Text variant="caption" color={colors.textSecondary}>
              Restore
            </Text>
          </Pressable>
          {canClose ? (
            <Animated.View entering={FadeIn}>
              <Pressable onPress={close} hitSlop={12} style={styles.close} accessibilityLabel="Close">
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </Animated.View>
          ) : (
            <View style={styles.close} />
          )}
        </Row>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {mode === 'exit' ? (
            <Animated.View key="exit" entering={FadeInDown} style={{ alignItems: 'center', gap: space.md }}>
              <Badge label="One-time offer" tone="violet" />
              <Text variant="display" center>
                Wait. 57% off.
              </Text>
              <Text color={colors.textSecondary} center style={{ maxWidth: 300 }}>
                Get a full year of Trckr Pro for less than a single month elsewhere. This offer won’t show again.
              </Text>
            </Animated.View>
          ) : (
            <Animated.View key="default" entering={FadeInDown} style={{ alignItems: 'center', gap: space.md }}>
              <LogoMark size={64} />
              <Text variant="title" center>
                Unlock Trckr Pro
              </Text>
              <Text color={colors.textSecondary} center style={{ maxWidth: 320 }}>
                {source === 'onboarding' ? 'Your plan is ready. Go Pro to get reminders, supply alerts and the full picture.' : 'Everything you need to stay consistent and see results.'}
              </Text>
            </Animated.View>
          )}

          <View style={{ gap: space.md }}>
            {FEATURES.map((f) => (
              <Row key={f.title}>
                <View style={styles.featIcon}>
                  <Ionicons name={f.icon} size={16} color={colors.accent} />
                </View>
                <Text style={{ flex: 1 }}>{f.title}</Text>
              </Row>
            ))}
          </View>

          <View style={{ gap: space.md }}>
            {plans.map((p) => {
              const active = p.id === selected;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    tap();
                    setSelected(p.id);
                  }}
                  style={[styles.plan, active && styles.planActive]}>
                  <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={22} color={active ? colors.accent : colors.textTertiary} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Row gap={space.sm}>
                      <Text variant="bodyStrong">{p.title}</Text>
                      {p.badge ? <Badge label={p.badge} tone={mode === 'exit' ? 'violet' : 'accent'} /> : null}
                    </Row>
                    <Text variant="caption" color={colors.textSecondary}>
                      {p.trialDays ? `${p.trialDays} days free, then ` : ''}
                      {p.anchorPrice ? <Text variant="caption" color={colors.textTertiary} style={{ textDecorationLine: 'line-through' }}>{p.anchorPrice}</Text> : null}
                      {p.anchorPrice ? ' ' : ''}
                      {p.price}/{p.period}
                    </Text>
                  </View>
                  {p.perWeek ? (
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text variant="bodyStrong">{p.perWeek}</Text>
                      <Text variant="micro" color={colors.textTertiary}>
                        PER WEEK
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Button title={cta} onPress={buy} loading={busy} disabled={!plan} />
          <Text variant="caption" color={colors.textTertiary} center>
            {plan?.trialDays ? `No charge today. Cancel anytime before your trial ends. ` : 'Cancel anytime. '}
            Renews automatically at {plan?.price}/{plan?.period} until canceled in Settings.
          </Text>
          <Row style={{ justifyContent: 'center' }} gap={space.lg}>
            <Pressable onPress={() => Linking.openURL(LEGAL.terms)}>
              <Text variant="caption" color={colors.textSecondary}>
                Terms
              </Text>
            </Pressable>
            <Pressable onPress={() => Linking.openURL(LEGAL.privacy)}>
              <Text variant="caption" color={colors.textSecondary}>
                Privacy
              </Text>
            </Pressable>
          </Row>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  top: { justifyContent: 'space-between', paddingHorizontal: space.xl, paddingVertical: space.sm },
  close: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  body: { padding: space.xl, gap: space.xxl, paddingBottom: space.xl },
  featIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  planActive: { borderColor: colors.accent, backgroundColor: 'rgba(110,242,192,0.06)' },
  footer: { paddingHorizontal: space.xl, paddingBottom: space.md, gap: space.md },
});
