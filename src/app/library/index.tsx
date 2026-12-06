import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Card, Chip, Divider, Field, ListItem, Screen, Text } from '@/components/ui';
import { CATEGORIES, LIBRARY, type CompoundCategory } from '@/data/library';
import { colors, space } from '@/theme/tokens';

export default function Library() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<CompoundCategory | null>(null);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return LIBRARY.filter((c) => (!cat || c.category === cat) && (!s || c.name.toLowerCase().includes(s) || c.aka?.toLowerCase().includes(s)));
  }, [q, cat]);

  return (
    <Screen edges={[]}>
      <Field placeholder="Search compounds" value={q} onChangeText={setQ} autoCorrect={false} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Chip label="All" selected={!cat} onPress={() => setCat(null)} />
        {CATEGORIES.map((c) => (
          <Chip key={c} label={c} selected={cat === c} onPress={() => setCat(cat === c ? null : c)} />
        ))}
      </View>
      <Card style={{ paddingVertical: space.xs }}>
        {list.map((c, i) => (
          <View key={c.id}>
            {i > 0 ? <Divider /> : null}
            <ListItem title={c.name} subtitle={`${c.category} · ${c.halfLifeNote}`} onPress={() => router.push({ pathname: '/library/[id]', params: { id: c.id } })} />
          </View>
        ))}
        {list.length === 0 ? (
          <Text color={colors.textSecondary} style={{ padding: space.md }}>
            No matches.
          </Text>
        ) : null}
      </Card>
      <Text variant="caption" color={colors.textTertiary}>
        Reference information for education only. Not medical advice and not dosing guidance.
      </Text>
    </Screen>
  );
}
