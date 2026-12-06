import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Ring } from '@/components/charts';
import { Badge, Card, EmptyState, Row, Screen, SectionHeader, Text, tap, type IconName } from '@/components/ui';
import { getCompound } from '@/data/library';
import { adherenceStreak, nextDose, todayItems } from '@/lib/schedule';
import { fmtNumber, fmtWeight, formatDate, formatTime, relativeDay } from '@/lib/util';
import { useRequireAccount } from '@/lib/useRequireAccount';
import { useStore } from '@/store/useStore';
import { colors, gradients, radius, space } from '@/theme/tokens';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Today() {
  const requireAccount = useRequireAccount();
  const router = useRouter();
  const profile = useStore((s) => s.profile);
  const protocols = useStore((s) => s.protocols);
  const logs = useStore((s) => s.logs);
  const supplies = useStore((s) => s.supplies);
  const weights = useStore((s) => s.weights);
  const isPro = useStore((s) => s.isPro);
  const logDose = useStore((s) => s.logDose);
  const deleteLog = useStore((s) => s.deleteLog);

  const items = useMemo(() => todayItems(protocols, logs), [protocols, logs]);
  const done = items.filter((i) => i.taken).length;
  const streak = useMemo(() => adherenceStreak(protocols, logs), [protocols, logs]);

  const upcoming = useMemo(
    () =>
      protocols
        .filter((p) => p.active)
        .map((p) => ({ p, at: nextDose(p, logs) }))
        .filter((x): x is { p: (typeof protocols)[number]; at: Date } => !!x.at && relativeDay(x.at) !== 'Today')
        .sort((a, b) => a.at.getTime() - b.at.getTime())
        .slice(0, 3),
    [protocols, logs],
  );

  const lowSupply = supplies.filter((s) => {
    const p = protocols.find((x) => x.id === s.protocolId);
    return p && s.remaining < p.dose * 3;
  });

  const pendingSetup = profile.interests.filter((id) => id !== 'other' && !protocols.some((p) => p.compoundId === id)).slice(0, 3);

  const latest = weights[weights.length - 1];
  const start = profile.startWeightKg;
  const change = latest && start ? latest.kg - start : undefined;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Text variant="caption" color={colors.textSecondary}>
            {formatDate(new Date(), { weekday: 'long', month: 'long', day: 'numeric' })}
          </Text>
          <Text variant="title">
            {greeting()}
            {profile.name ? `, ${profile.name}` : ''}
          </Text>
        </View>
        {!isPro ? (
          <Pressable onPress={() => router.push({ pathname: '/paywall', params: { source: 'today_badge' } })}>
            <LinearGradient colors={gradients.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.proPill}>
              <Ionicons name="sparkles" size={14} color={colors.accentInk} />
              <Text variant="caption" color={colors.accentInk}>
                Pro
              </Text>
            </LinearGradient>
          </Pressable>
        ) : null}
      </Row>

      <Animated.View entering={FadeInDown.duration(400)}>
        <LinearGradient colors={['#14231E', '#111318']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <Ring size={112} stroke={11} progress={items.length ? done / items.length : 0}>
            <Text variant="number">
              {done}/{items.length}
            </Text>
            <Text variant="micro" color={colors.textSecondary}>
              TODAY
            </Text>
          </Ring>
          <View style={{ flex: 1, gap: space.md }}>
            <Stat icon="flame" color={colors.amber} label="Day streak" value={String(streak)} />
            <Stat
              icon="trending-down"
              color={colors.accent}
              label={change !== undefined ? 'Since start' : 'Weight'}
              value={change !== undefined ? `${change > 0 ? '+' : ''}${fmtWeight(change, profile.weightUnit)}` : latest ? fmtWeight(latest.kg, profile.weightUnit) : '—'}
            />
          </View>
        </LinearGradient>
      </Animated.View>

      <Row gap={space.sm}>
        <QuickAction icon="scale" label="Weight" onPress={() => router.push('/progress')} />
        <QuickAction icon="happy" label="Check-in" onPress={() => router.push('/check-in')} />
        <QuickAction icon="share-social" label="Share" onPress={() => requireAccount() && router.push('/post/new')} />
        <QuickAction icon="book" label="Library" onPress={() => router.push('/library')} />
      </Row>

      <View style={{ gap: space.md }}>
        <SectionHeader title="Today’s doses" action={protocols.length ? 'Add' : undefined} onAction={() => router.push('/protocol/new')} />
        {protocols.length === 0 ? (
          <EmptyState icon="flask" title="Add your first protocol" body="Set up what you take and when. We’ll remind you and keep the log for you." action="Add protocol" onAction={() => router.push('/protocol/new')} />
        ) : items.length === 0 ? (
          <Card>
            <Row>
              <Ionicons name="moon" size={20} color={colors.violet} />
              <Text color={colors.textSecondary} style={{ flex: 1 }}>
                Nothing scheduled today. Enjoy the day off.
              </Text>
            </Row>
          </Card>
        ) : (
          items.map(({ protocol: p, taken }) => (
            <Card key={p.id} onPress={() => router.push({ pathname: '/protocol/[id]', params: { id: p.id } })}>
              <Row>
                <View style={[styles.dot, { backgroundColor: p.color }]} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{p.name}</Text>
                  <Text variant="caption" color={colors.textSecondary}>
                    {fmtNumber(p.dose)} {p.unit}
                    {p.syringeUnits ? ` · ${fmtNumber(p.syringeUnits)} units` : ''} · {taken ? `Logged ${formatTime(toHHMM(taken.takenAt))}` : formatTime(p.time)}
                  </Text>
                </View>
                <Pressable
                  hitSlop={8}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: Boolean(taken) }}
                  accessibilityLabel={taken ? `Undo ${p.name} dose` : `Log ${p.name} dose`}
                  onPress={() => {
                    if (taken) {
                      tap();
                      deleteLog(taken.id);
                    } else {
                      tap('success');
                      logDose({ protocolId: p.id, takenAt: new Date().toISOString(), dose: p.dose, unit: p.unit });
                    }
                  }}
                  onLongPress={() => router.push({ pathname: '/log-dose', params: { protocolId: p.id } })}
                  style={[styles.check, taken && { backgroundColor: colors.accent, borderColor: colors.accent }]}>
                  <Ionicons name="checkmark" size={20} color={taken ? colors.accentInk : colors.textTertiary} />
                </Pressable>
              </Row>
            </Card>
          ))
        )}
        {items.length > 0 ? (
          <Text variant="caption" color={colors.textTertiary} center>
            Tap to log · hold to add details
          </Text>
        ) : null}
      </View>

      {pendingSetup.length > 0 ? (
        <View style={{ gap: space.md }}>
          <SectionHeader title="Finish setting up" />
          {pendingSetup.map((id) => (
            <Card key={id} onPress={() => router.push({ pathname: '/protocol/new', params: { compoundId: id } })}>
              <Row>
                <Ionicons name="add-circle" size={22} color={colors.accent} />
                <Text variant="bodyStrong" style={{ flex: 1 }}>
                  Add {getCompound(id)?.name}
                </Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
              </Row>
            </Card>
          ))}
        </View>
      ) : null}

      {lowSupply.length > 0 ? (
        <Card onPress={() => router.push('/supply')} style={{ borderColor: 'rgba(255,198,92,0.35)' }}>
          <Row>
            <Ionicons name="warning" size={20} color={colors.amber} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">Running low</Text>
              <Text variant="caption" color={colors.textSecondary}>
                {lowSupply.map((s) => s.label).join(', ')} · under 3 doses left
              </Text>
            </View>
            <Badge label="Supply" tone="amber" />
          </Row>
        </Card>
      ) : null}

      {upcoming.length > 0 ? (
        <View style={{ gap: space.md }}>
          <SectionHeader title="Coming up" />
          <Card style={{ paddingVertical: space.sm }}>
            {upcoming.map(({ p, at }, i) => (
              <Row key={p.id} style={[styles.upRow, i > 0 && styles.upBorder]}>
                <View style={[styles.dot, { backgroundColor: p.color }]} />
                <Text style={{ flex: 1 }}>{p.name}</Text>
                <Text variant="caption" color={colors.textSecondary}>
                  {relativeDay(at)} · {formatTime(p.time)}
                </Text>
              </Row>
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

const toHHMM = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function Stat({ icon, color, label, value }: { icon: IconName; color: string; label: string; value: string }) {
  return (
    <Row gap={space.sm}>
      <View style={[styles.statIcon, { backgroundColor: color + '22' }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <View>
        <Text variant="bodyStrong">{value}</Text>
        <Text variant="caption" color={colors.textSecondary}>
          {label}
        </Text>
      </View>
    </Row>
  );
}

function QuickAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.quick, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={20} color={colors.text} />
      <Text variant="caption" color={colors.textSecondary}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  proPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.xl, padding: space.xl, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  quick: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  dot: { width: 10, height: 10, borderRadius: 5 },
  check: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  upRow: { paddingVertical: space.md },
  upBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});

