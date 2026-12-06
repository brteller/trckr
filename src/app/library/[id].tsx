import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { Badge, Button, Card, Row, Screen, Text } from '@/components/ui';
import { getCompound } from '@/data/library';
import { useStore } from '@/store/useStore';
import { colors, space } from '@/theme/tokens';

export default function CompoundDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const c = getCompound(id);
  const tracking = useStore((s) => s.protocols.some((p) => p.compoundId === id));
  if (!c) return null;

  const rows: [string, string][] = [
    ['Category', c.category],
    ['Route', c.route],
    ['Half-life', c.halfLifeNote],
  ];
  if (c.aka) rows.unshift(['Also known as', c.aka]);

  return (
    <Screen edges={[]}>
      <View style={{ gap: space.sm }}>
        <Row gap={space.sm}>
          <Badge label={c.category} tone="violet" />
          {c.approved ? <Badge label="FDA-approved use" tone="accent" /> : <Badge label="Investigational" tone="amber" />}
        </Row>
        <Text variant="title">{c.name}</Text>
        <Text color={colors.textSecondary}>{c.summary}</Text>
      </View>
      <Card style={{ gap: space.md }}>
        {rows.map(([k, v]) => (
          <Row key={k} style={{ justifyContent: 'space-between' }}>
            <Text color={colors.textSecondary}>{k}</Text>
            <Text variant="bodyStrong" style={{ flexShrink: 1, textAlign: 'right' }}>
              {v}
            </Text>
          </Row>
        ))}
      </Card>
      {c.approved ? (
        <Card>
          <Text variant="caption" color={colors.textSecondary}>
            {c.approved}
          </Text>
        </Card>
      ) : (
        <Card>
          <Text variant="caption" color={colors.textSecondary}>
            Not approved by the FDA for human use. Most evidence comes from early or animal research.
          </Text>
        </Card>
      )}
      {!tracking ? <Button title={`Track ${c.name}`} icon="add" onPress={() => router.push({ pathname: '/protocol/new', params: { compoundId: c.id } })} /> : null}
      <Text variant="caption" color={colors.textTertiary}>
        For education only. Trckr does not provide dosing guidance. Talk to a licensed clinician before starting, stopping or changing anything.
      </Text>
    </Screen>
  );
}
