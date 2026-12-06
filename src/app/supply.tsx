import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { showAlert } from '@/components/Dialog';
import { Bar } from '@/components/charts';
import { Button, Card, Chip, EmptyState, Field, Row, Screen, SectionHeader, Text, tap } from '@/components/ui';
import { fmtNumber, formatDate } from '@/lib/util';
import { useStore } from '@/store/useStore';
import { colors, space } from '@/theme/tokens';

export default function SupplyScreen() {
  const params = useLocalSearchParams<{ protocolId?: string }>();
  const protocols = useStore((s) => s.protocols);
  const supplies = useStore((s) => s.supplies);
  const upsert = useStore((s) => s.upsertSupply);
  const remove = useStore((s) => s.deleteSupply);

  const [protocolId, setProtocolId] = useState<string | undefined>(params.protocolId ?? protocols.find((p) => !supplies.some((s) => s.protocolId === p.id))?.id);
  const editing = supplies.find((s) => s.protocolId === protocolId);
  const protocol = protocols.find((p) => p.id === protocolId);
  const [label, setLabel] = useState(editing?.label ?? '');
  const [total, setTotal] = useState(editing ? String(editing.totalAmount) : '');
  const [remaining, setRemaining] = useState(editing ? String(editing.remaining) : '');

  const pick = (id: string) => {
    setProtocolId(id);
    const s = supplies.find((x) => x.protocolId === id);
    setLabel(s?.label ?? '');
    setTotal(s ? String(s.totalAmount) : '');
    setRemaining(s ? String(s.remaining) : '');
  };

  const save = () => {
    if (!protocol) return;
    const t = parseFloat(total);
    const r = remaining ? parseFloat(remaining) : t;
    if (!(t > 0)) return;
    upsert({ id: editing?.id, protocolId: protocol.id, label: label.trim() || `${protocol.name} supply`, totalAmount: t, remaining: Math.min(r, t), unit: protocol.unit, openedAt: editing?.openedAt ?? new Date().toISOString() });
    tap('success');
  };

  if (protocols.length === 0) {
    return (
      <Screen edges={[]}>
        <EmptyState icon="cube" title="No protocols yet" body="Add a protocol first, then track its supply here." />
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <View style={{ gap: space.md }}>
        {supplies.map((s) => {
          const p = protocols.find((x) => x.id === s.protocolId);
          if (!p) return null;
          const low = s.remaining < p.dose * 3;
          return (
            <Card key={s.id} onPress={() => pick(p.id)} style={{ gap: space.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text variant="bodyStrong">{s.label}</Text>
                <Text variant="caption" color={low ? colors.amber : colors.textSecondary}>
                  {Math.floor(s.remaining / p.dose)} doses left
                </Text>
              </Row>
              <Bar value={s.remaining / s.totalAmount} color={low ? colors.amber : p.color} />
              <Text variant="caption" color={colors.textTertiary}>
                {fmtNumber(s.remaining)} of {fmtNumber(s.totalAmount)} {s.unit} · opened {formatDate(s.openedAt)}
              </Text>
            </Card>
          );
        })}
      </View>

      <View style={{ gap: space.md }}>
        <SectionHeader title={editing ? 'Update supply' : 'Add supply'} />
        <View style={styles.wrap}>
          {protocols.map((p) => (
            <Chip key={p.id} label={p.name} selected={p.id === protocolId} onPress={() => pick(p.id)} />
          ))}
        </View>
        {protocol ? (
          <>
            <Field label="Label" placeholder={`e.g. ${protocol.name} pen #2`} value={label} onChangeText={setLabel} />
            <Row>
              <View style={{ flex: 1 }}>
                <Field label={`Total (${protocol.unit})`} keyboardType="decimal-pad" value={total} onChangeText={setTotal} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label={`Remaining (${protocol.unit})`} placeholder="Same as total" keyboardType="decimal-pad" value={remaining} onChangeText={setRemaining} />
              </View>
            </Row>
            <Text variant="caption" color={colors.textTertiary}>
              Enter amounts in the same unit as your dose. Each logged dose counts down automatically.
            </Text>
            <Button title={editing ? 'Save' : 'Add supply'} onPress={save} disabled={!(parseFloat(total) > 0)} />
            {editing ? (
              <Button
                title="Remove"
                variant="danger"
                onPress={() =>
                  showAlert('Remove supply?', undefined, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => remove(editing.id) },
                  ])
                }
              />
            ) : null}
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
