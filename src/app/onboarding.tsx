import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/brand';
import { Bar } from '@/components/charts';
import { Button, Chip, Field, Row, Segmented, Text, tap, type IconName } from '@/components/ui';
import { LIBRARY } from '@/data/library';
import { requestNotificationPermission } from '@/lib/notifications';
import { formatTime, fromDisplayWeight } from '@/lib/util';
import type { Goal, WeightUnit } from '@/store/types';
import { useAuth } from '@/store/useAuth';
import { useStore } from '@/store/useStore';
import { colors, gradients, radius, space } from '@/theme/tokens';

const GOALS: { id: Goal; label: string; icon: IconName; body: string }[] = [
  { id: 'lose_weight', label: 'Lose weight', icon: 'trending-down', body: 'GLP-1s and metabolic protocols' },
  { id: 'recovery', label: 'Recover and heal', icon: 'bandage', body: 'Injury, joints and soft tissue' },
  { id: 'performance', label: 'Build and perform', icon: 'barbell', body: 'Body composition and training' },
  { id: 'longevity', label: 'Longevity', icon: 'leaf', body: 'Healthspan and energy' },
  { id: 'track_rx', label: 'Track a prescription', icon: 'medical', body: 'Stay on schedule with my doctor’s plan' },
];

const TIMES = ['06:00', '07:00', '08:00', '09:00', '12:00', '18:00', '20:00', '21:00'];
const STEPS = ['welcome', 'goals', 'compounds', 'body', 'reminders', 'disclaimer', 'building'] as const;
type Step = (typeof STEPS)[number];

export default function Onboarding() {
  const router = useRouter();
  const updateProfile = useStore((s) => s.updateProfile);
  const addWeight = useStore((s) => s.addWeight);
  const completeOnboarding = useStore((s) => s.completeOnboarding);
  const onboarded = useStore((s) => s.onboarded);
  const accountName = useAuth((s) => s.user?.name);

  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const [goals, setGoals] = useState<Goal[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [unit, setUnit] = useState<WeightUnit>('lb');
  const [weight, setWeight] = useState('');
  const [goalWeight, setGoalWeight] = useState('');
  const [time, setTime] = useState('08:00');
  const [agreed, setAgreed] = useState(false);

  // Signing in to an existing account restores settings via sync, which marks onboarding done.
  const finishing = useRef(false);
  useEffect(() => {
    if (onboarded && !finishing.current) router.replace('/');
  }, [onboarded, router]);

  const idx = STEPS.indexOf(step);
  const next = () => setStep(STEPS[Math.min(STEPS.length - 1, idx + 1)]);
  const back = () => setStep(STEPS[Math.max(0, idx - 1)]);

  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const finish = () => {
    const w = parseFloat(weight);
    const g = parseFloat(goalWeight);
    const finalName = name.trim() || accountName || '';
    updateProfile({
      name: finalName,
      handle: finalName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'trckr' + Math.floor(Math.random() * 9999),
      goals,
      interests,
      weightUnit: unit,
      reminderTime: time,
      goalWeightKg: g > 0 ? fromDisplayWeight(g, unit) : undefined,
      acceptedDisclaimerAt: new Date().toISOString(),
    });
    if (w > 0) addWeight(fromDisplayWeight(w, unit));
    finishing.current = true;
    completeOnboarding();
    router.replace('/');
    router.push({ pathname: '/paywall', params: { source: 'onboarding' } });
  };

  const canContinue = useMemo(() => {
    switch (step) {
      case 'goals':
        return goals.length > 0;
      case 'disclaimer':
        return agreed;
      default:
        return true;
    }
  }, [step, goals, agreed]);

  if (step === 'building') return <Building name={name} onDone={finish} />;

  return (
    <SafeAreaView style={styles.root}>
      {step === 'welcome' ? (
        <Welcome onStart={next} onSignIn={() => router.push({ pathname: '/auth/email', params: { mode: 'login' } })} />
      ) : (
        <>
          <Row style={styles.top}>
            <Pressable onPress={back} hitSlop={12}>
              <Ionicons name="chevron-back" size={26} color={colors.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Bar value={idx / (STEPS.length - 1)} height={4} />
            </View>
            <View style={{ width: 26 }} />
          </Row>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Animated.View key={step} entering={FadeInDown.duration(350)} exiting={FadeOut.duration(150)} style={{ gap: space.xxl }}>
              {step === 'goals' && (
                <>
                  <Header title="What brings you to Trckr?" sub="Pick all that apply. We’ll tailor your dashboard." />
                  <View style={{ gap: space.md }}>
                    {GOALS.map((g) => (
                      <OptionCard key={g.id} icon={g.icon} title={g.label} body={g.body} selected={goals.includes(g.id)} onPress={() => setGoals(toggle(goals, g.id))} />
                    ))}
                  </View>
                </>
              )}
              {step === 'compounds' && (
                <>
                  <Header title="What are you tracking?" sub="Pick any you use now or plan to. You can add more later." />
                  <View style={styles.chips}>
                    {LIBRARY.map((c) => (
                      <Chip key={c.id} label={c.name} selected={interests.includes(c.id)} onPress={() => setInterests(toggle(interests, c.id))} />
                    ))}
                    <Chip label="Something else" icon="add" selected={interests.includes('other')} onPress={() => setInterests(toggle(interests, 'other'))} />
                  </View>
                </>
              )}
              {step === 'body' && (
                <>
                  <Header title="Set your starting point" sub="Your progress is measured from here. Optional, and always private." />
                  <Field label="First name" placeholder="Alex" value={name} onChangeText={setName} autoCapitalize="words" />
                  <Segmented
                    options={[
                      { label: 'lb', value: 'lb' },
                      { label: 'kg', value: 'kg' },
                    ]}
                    value={unit}
                    onChange={setUnit}
                  />
                  <Row>
                    <View style={{ flex: 1 }}>
                      <Field label={`Current weight (${unit})`} placeholder={unit === 'lb' ? '210' : '95'} keyboardType="decimal-pad" value={weight} onChangeText={setWeight} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field label={`Goal weight (${unit})`} placeholder={unit === 'lb' ? '180' : '82'} keyboardType="decimal-pad" value={goalWeight} onChangeText={setGoalWeight} />
                    </View>
                  </Row>
                </>
              )}
              {step === 'reminders' && (
                <>
                  <Header title="When should we remind you?" sub="People who turn on reminders miss far fewer doses. You can set times per protocol later." />
                  <View style={styles.chips}>
                    {TIMES.map((t) => (
                      <Chip key={t} label={formatTime(t)} selected={time === t} onPress={() => setTime(t)} />
                    ))}
                  </View>
                  <LinearGradient colors={gradients.card} style={styles.notifPreview}>
                    <View style={styles.notifIcon}>
                      <Text variant="bodyStrong" color={colors.accentInk}>
                        t
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="caption" color={colors.textSecondary}>
                        TRCKR · now
                      </Text>
                      <Text variant="bodyStrong">Time for your dose</Text>
                      <Text variant="caption" color={colors.textSecondary}>
                        Tap to log it and keep your streak going
                      </Text>
                    </View>
                  </LinearGradient>
                </>
              )}
              {step === 'disclaimer' && (
                <>
                  <Header title="One important note" sub="Trckr is a personal log, not a medical device." />
                  <View style={{ gap: space.lg }}>
                    {[
                      ['document-text', 'Trckr records what you tell it. It doesn’t recommend, calculate or prescribe doses.'],
                      ['medkit', 'Always follow your prescriber’s instructions and talk to a doctor before making changes.'],
                      ['lock-closed', 'Your health data stays private. Only what you choose to post is shared.'],
                    ].map(([icon, text]) => (
                      <Row key={text} style={{ alignItems: 'flex-start' }}>
                        <Ionicons name={icon as IconName} size={22} color={colors.accent} />
                        <Text style={{ flex: 1 }} color={colors.textSecondary}>
                          {text}
                        </Text>
                      </Row>
                    ))}
                  </View>
                  <Pressable
                    onPress={() => {
                      tap();
                      setAgreed(!agreed);
                    }}
                    style={[styles.agree, agreed && { borderColor: colors.accent }]}>
                    <Ionicons name={agreed ? 'checkbox' : 'square-outline'} size={22} color={agreed ? colors.accent : colors.textSecondary} />
                    <Text style={{ flex: 1 }}>I understand Trckr is for tracking only and isn’t medical advice.</Text>
                  </Pressable>
                </>
              )}
            </Animated.View>
          </ScrollView>
          <View style={styles.footer}>
            <Button
              title="Continue"
              disabled={!canContinue}
              onPress={async () => {
                if (step === 'reminders') await requestNotificationPermission().catch(() => false);
                next();
              }}
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

function Header({ title, sub }: { title: string; sub: string }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="title">{title}</Text>
      <Text color={colors.textSecondary}>{sub}</Text>
    </View>
  );
}

function OptionCard({ icon, title, body, selected, onPress }: { icon: IconName; title: string; body: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={[styles.option, selected && styles.optionSelected]}>
      <View style={[styles.optionIcon, selected && { backgroundColor: colors.accent }]}>
        <Ionicons name={icon} size={20} color={selected ? colors.accentInk : colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" color={colors.textSecondary}>
          {body}
        </Text>
      </View>
      <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={selected ? colors.accent : colors.textTertiary} />
    </Pressable>
  );
}

function Welcome({ onStart, onSignIn }: { onStart: () => void; onSignIn: () => void }) {
  return (
    <LinearGradient colors={gradients.hero} style={{ flex: 1 }}>
      <View style={styles.welcome}>
        <Animated.View entering={FadeIn.duration(600)} style={{ alignItems: 'center', gap: space.xl }}>
          <LogoMark size={88} />
          <Text variant="display" center>
            trckr
          </Text>
          <Text variant="heading" color={colors.textSecondary} center style={{ maxWidth: 300 }}>
            Every dose, every pound, every win. In one place.
          </Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(300).duration(500)} style={{ gap: space.lg, width: '100%' }}>
          {[
            ['checkmark-done', 'Log peptide and GLP-1 doses in one tap'],
            ['notifications', 'Never miss a shot with smart reminders'],
            ['trending-down', 'See your progress and share your wins'],
          ].map(([icon, text]) => (
            <Row key={text}>
              <View style={styles.welcomeIcon}>
                <Ionicons name={icon as IconName} size={18} color={colors.accent} />
              </View>
              <Text style={{ flex: 1 }}>{text}</Text>
            </Row>
          ))}
        </Animated.View>
        <View style={{ width: '100%', gap: space.md }}>
          <Button title="Get started" onPress={onStart} style={{ width: '100%' }} />
          <Pressable onPress={onSignIn} hitSlop={8} style={{ alignSelf: 'center', padding: space.sm }}>
            <Text color={colors.textSecondary}>
              Already have an account? <Text color={colors.accent}>Sign in</Text>
            </Text>
          </Pressable>
        </View>
      </View>
    </LinearGradient>
  );
}

function Building({ name, onDone }: { name: string; onDone: () => void }) {
  const [p, setP] = useState(0);
  const lines = ['Setting up your log', 'Personalizing your dashboard', 'Preparing reminders', 'Ready'];
  useEffect(() => {
    const t = setInterval(() => setP((x) => Math.min(1, x + 0.02)), 50);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (p >= 1) {
      const t = setTimeout(onDone, 400);
      return () => clearTimeout(t);
    }
  }, [p, onDone]);
  return (
    <SafeAreaView style={[styles.root, { justifyContent: 'center', padding: space.xxl, gap: space.xxl }]}>
      <Text variant="title" center>
        {name ? `Building your plan, ${name.trim()}` : 'Building your plan'}
      </Text>
      <Bar value={p} height={8} />
      <View style={{ gap: space.md }}>
        {lines.map((l, i) => {
          const done = p >= (i + 1) / lines.length;
          return (
            <Row key={l}>
              <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={done ? colors.accent : colors.textTertiary} />
              <Text color={done ? colors.text : colors.textTertiary}>{l}</Text>
            </Row>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: space.xl, paddingVertical: space.md },
  body: { padding: space.xl, paddingBottom: space.huge },
  footer: { padding: space.xl, paddingTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  optionSelected: { borderColor: colors.accent, backgroundColor: colors.accentDim },
  optionIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' },
  notifPreview: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  notifIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  agree: { flexDirection: 'row', gap: space.md, alignItems: 'center', padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  welcome: { flex: 1, padding: space.xxl, justifyContent: 'space-between', paddingTop: 80 },
  welcomeIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentDim, alignItems: 'center', justifyContent: 'center' },
});
