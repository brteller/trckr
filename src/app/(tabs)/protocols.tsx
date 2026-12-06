import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Bar } from '@/components/charts';
import { Badge, Card, EmptyState, IconButton, ListItem, Row, Screen, SectionHeader, Text } from '@/components/ui';
import { nextDose, scheduleLabel } from '@/lib/schedule';
import { FREE_PROTOCOL_LIMIT, useProGate } from '@/lib/usePro';
import { fmtNumber, formatTime, relativeDay } from '@/lib/util';
import { useStore } from '@/store/useStore';
import { colors, space } from '@/theme/tokens';

export default function Protocols() {
  const router = useRouter();
  const protocols = useStore((s) => s.protocols);
  const logs = useStore((s) => s.logs);
  const supplies = useStore((s) => s.supplies);
  const isPro = useStore((s) => s.isPro);
  const gate = useProGate();

  const add = () => {
    if (protocols.length >= FREE_PROTOCOL_LIMIT && !isPro && !gate('protocol_limit')) return;
    router.push('/protocol/new');
  };

  const active = protocols.filter((p) => p.active);
  const paused = protocols.filter((p) => !p.active);

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="title">Protocols</Text>
        <IconButton icon="add" filled onPress={add} />
      </Row>

      {protocols.length === 0 ? (
        <EmptyState icon="flask" title="Build your stack" body="Add each peptide or GLP-1 you take. Combine as many as you like into one daily view." action="Add protocol" onAction={add} />
      ) : (
        <View style={{ gap: space.md }}>
          {active.map((p) => {
            const next = nextDose(p, logs);
            const supply = supplies.find((s) => s.protocolId === p.id);
            return (
              <Card key={p.id} onPress={() => router.push({ pathname: '/protocol/[id]', params: { id: p.id } })} style={{ gap: space.md }}>
                <Row>
                  <View style={[styles.swatch, { backgroundColor: p.color + '22' }]}>
                    <Ionicons name="flask" size={18} color={p.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{p.name}</Text>
                    <Text variant="caption" color={colors.textSecondary}>
                      {fmtNumber(p.dose)} {p.unit} · {scheduleLabel(p)}
                    </Text>
                  </View>
                  {next ? <Badge label={`${relativeDay(next)} ${formatTime(p.time)}`} tone="neutral" /> : null}
                </Row>
                {supply ? (
                  <View style={{ gap: 6 }}>
                    <Bar value={supply.remaining / supply.totalAmount} color={supply.remaining < p.dose * 3 ? colors.amber : p.color} height={6} />
                    <Text variant="caption" color={colors.textTertiary}>
                      {Math.floor(supply.remaining / p.dose)} doses left in {supply.label}
                    </Text>
                  </View>
                ) : null}
              </Card>
            );
          })}
          {!isPro && protocols.length >= FREE_PROTOCOL_LIMIT ? (
            <Card onPress={() => gate('protocol_limit')}>
              <Row>
                <Ionicons name="lock-closed" size={18} color={colors.accent} />
                <Text style={{ flex: 1 }} color={colors.textSecondary}>
                  Free plan includes {FREE_PROTOCOL_LIMIT} protocol. Go Pro to stack unlimited.
                </Text>
              </Row>
            </Card>
          ) : null}
          {paused.length > 0 ? (
            <>
              <SectionHeader title="Paused" />
              {paused.map((p) => (
                <ListItem key={p.id} icon="pause" iconColor={colors.textSecondary} title={p.name} subtitle={`${fmtNumber(p.dose)} ${p.unit}`} onPress={() => router.push({ pathname: '/protocol/[id]', params: { id: p.id } })} />
              ))}
            </>
          ) : null}
        </View>
      )}

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Tools" />
        <Card style={{ paddingVertical: space.xs }}>
          <ListItem icon="cube" title="Supply" subtitle="Vials, pens and what’s left" onPress={() => gate('supply') && router.push('/supply')} right={!isPro ? <Ionicons name="lock-closed" size={16} color={colors.textTertiary} /> : undefined} />
          <ListItem icon="book" iconColor={colors.violet} title="Library" subtitle="Half-lives and reference notes" onPress={() => router.push('/library')} />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  swatch: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
