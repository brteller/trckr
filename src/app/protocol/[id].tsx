import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { showAlert } from '@/components/Dialog';
import { Bar, LineChart } from '@/components/charts';
import { Badge, Button, Card, Divider, IconButton, ListItem, Row, Screen, SectionHeader, Text } from '@/components/ui';
import { getCompound } from '@/data/library';
import { activeLevelSeries, adherenceRate, nextDose, scheduleLabel } from '@/lib/schedule';
import { useNow } from '@/lib/useNow';
import { useProGate } from '@/lib/usePro';
import { fmtNumber, formatDate, formatTime, relativeDay } from '@/lib/util';
import { useStore } from '@/store/useStore';
import { colors, radius, space } from '@/theme/tokens';

export default function ProtocolDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const protocol = useStore((s) => s.protocols.find((p) => p.id === id));
  const allLogs = useStore((s) => s.logs);
  const supply = useStore((s) => s.supplies.find((x) => x.protocolId === id));
  const isPro = useStore((s) => s.isPro);
  const upsert = useStore((s) => s.upsertProtocol);
  const remove = useStore((s) => s.deleteProtocol);
  const deleteLog = useStore((s) => s.deleteLog);
  const gate = useProGate();
  const now = useNow();

  const logs = useMemo(() => allLogs.filter((l) => l.protocolId === id), [allLogs, id]);
  const series = useMemo(() => (protocol ? activeLevelSeries(protocol, allLogs) : []), [protocol, allLogs]);
  const adherence = useMemo(() => (protocol ? adherenceRate([protocol], allLogs) : null), [protocol, allLogs]);

  if (!protocol) {
    return (
      <Screen edges={[]}>
        <Text color={colors.textSecondary}>This protocol was removed.</Text>
      </Screen>
    );
  }

  const compound = getCompound(protocol.compoundId);
  const next = nextDose(protocol, allLogs);
  const lastSite = logs.find((l) => l.site)?.site;

  const confirmDelete = () =>
    showAlert('Delete protocol?', 'This removes the protocol, its dose history and supply.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          remove(protocol.id);
          router.back();
        },
      },
    ]);

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ headerRight: () => <IconButton icon="create-outline" onPress={() => router.push({ pathname: '/protocol/new', params: { id: protocol.id } })} /> }} />

      <View style={{ gap: space.sm }}>
        <Row gap={space.sm}>
          <View style={[styles.dot, { backgroundColor: protocol.color }]} />
          {compound ? <Badge label={compound.category} tone="neutral" /> : null}
          {!protocol.active ? <Badge label="Paused" tone="amber" /> : null}
        </Row>
        <Text variant="title">{protocol.name}</Text>
        <Text color={colors.textSecondary}>
          {fmtNumber(protocol.dose)} {protocol.unit}
          {protocol.syringeUnits ? ` (${fmtNumber(protocol.syringeUnits)} units)` : ''} · {scheduleLabel(protocol)} · {formatTime(protocol.time)}
        </Text>
      </View>

      <Row gap={space.md}>
        <Card style={{ flex: 1, gap: 4 }}>
          <Text variant="micro" color={colors.textTertiary}>
            NEXT DOSE
          </Text>
          <Text variant="bodyStrong">{next ? `${relativeDay(next)}` : '—'}</Text>
          <Text variant="caption" color={colors.textSecondary}>
            {next ? formatTime(protocol.time) : protocol.active ? 'Not scheduled' : 'Paused'}
          </Text>
        </Card>
        <Card style={{ flex: 1, gap: 4 }}>
          <Text variant="micro" color={colors.textTertiary}>
            30-DAY ADHERENCE
          </Text>
          <Text variant="bodyStrong">{adherence === null ? '—' : `${Math.round(adherence * 100)}%`}</Text>
          <Text variant="caption" color={colors.textSecondary}>
            {logs.length} doses logged
          </Text>
        </Card>
      </Row>

      <Button title="Log a dose" icon="add" onPress={() => router.push({ pathname: '/log-dose', params: { protocolId: protocol.id } })} />

      {compound?.halfLifeHours ? (
        <View style={{ gap: space.md }}>
          <SectionHeader title="Estimated active level" />
          <Card>
            {isPro ? (
              <>
                <LineChart data={series.map((p) => ({ x: p.t, y: p.v }))} height={150} color={protocol.color} nowX={now} />
                <Text variant="caption" color={colors.textTertiary} style={{ marginTop: space.sm }}>
                  Educational estimate from logged doses and a {compound.halfLifeNote.toLowerCase()} half-life. Not a measurement.
                </Text>
              </>
            ) : (
              <Pressable onPress={() => gate('active_level')} style={styles.locked}>
                <Ionicons name="lock-closed" size={20} color={colors.accent} />
                <Text variant="bodyStrong">See how levels build over time</Text>
                <Text variant="caption" color={colors.textSecondary}>
                  Available with Trckr Pro
                </Text>
              </Pressable>
            )}
          </Card>
        </View>
      ) : null}

      <View style={{ gap: space.md }}>
        <SectionHeader title="Supply" action={supply ? 'Manage' : 'Add'} onAction={() => gate('supply') && router.push({ pathname: '/supply', params: { protocolId: protocol.id } })} />
        {supply ? (
          <Card style={{ gap: space.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="bodyStrong">{supply.label}</Text>
              <Text variant="caption" color={colors.textSecondary}>
                {fmtNumber(supply.remaining)} / {fmtNumber(supply.totalAmount)} {supply.unit}
              </Text>
            </Row>
            <Bar value={supply.remaining / supply.totalAmount} color={supply.remaining < protocol.dose * 3 ? colors.amber : colors.accent} />
            <Text variant="caption" color={colors.textSecondary}>
              About {Math.floor(supply.remaining / protocol.dose)} doses left
            </Text>
          </Card>
        ) : (
          <Text variant="caption" color={colors.textSecondary}>
            Track how much you have left and get a heads-up before you run out.
          </Text>
        )}
      </View>

      {protocol.trackSites && lastSite ? (
        <Card>
          <Row>
            <Ionicons name="body" size={20} color={colors.violet} />
            <Text style={{ flex: 1 }}>
              Last site: <Text variant="bodyStrong">{lastSite}</Text>
            </Text>
          </Row>
        </Card>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionHeader title="History" />
        {logs.length === 0 ? (
          <Text variant="caption" color={colors.textSecondary}>
            No doses logged yet.
          </Text>
        ) : (
          <Card style={{ paddingVertical: space.xs }}>
            {logs.slice(0, 30).map((l, i) => (
              <View key={l.id}>
                {i > 0 ? <Divider /> : null}
                <ListItem
                  title={`${fmtNumber(l.dose)} ${l.unit}${l.site ? ` · ${l.site}` : ''}`}
                  subtitle={`${formatDate(l.takenAt, { weekday: 'short', month: 'short', day: 'numeric' })} · ${new Date(l.takenAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${l.note ? ` · ${l.note}` : ''}`}
                  onPress={() =>
                    showAlert('Dose', undefined, [
                      { text: 'Edit', onPress: () => router.push({ pathname: '/log-dose', params: { protocolId: protocol.id, logId: l.id } }) },
                      { text: 'Delete', style: 'destructive', onPress: () => deleteLog(l.id) },
                      { text: 'Cancel', style: 'cancel' },
                    ])
                  }
                />
              </View>
            ))}
          </Card>
        )}
      </View>

      {compound ? <ListItem icon="book" title={`About ${compound.name}`} subtitle="Library reference" onPress={() => router.push({ pathname: '/library/[id]', params: { id: compound.id } })} /> : null}

      <Row gap={space.md}>
        <Button title={protocol.active ? 'Pause' : 'Resume'} variant="secondary" style={{ flex: 1 }} onPress={() => upsert({ ...protocol, active: !protocol.active })} />
        <Button title="Delete" variant="danger" style={{ flex: 1 }} onPress={confirmDelete} />
      </Row>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dot: { width: 12, height: 12, borderRadius: 6 },
  locked: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl, borderRadius: radius.md },
});
