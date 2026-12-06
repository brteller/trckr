import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Chip, Field, Row, Screen, Text, tap } from '@/components/ui';
import { SIDE_EFFECTS } from '@/lib/util';
import { useStore } from '@/store/useStore';
import { colors, radius, space } from '@/theme/tokens';

function Scale({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" color={colors.textSecondary}>
        {label}
      </Text>
      <Row gap={space.sm}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            onPress={() => {
              tap();
              onChange(n);
            }}
            style={[styles.dot, value === n && styles.dotOn]}>
            <Text variant="bodyStrong" color={value === n ? colors.accentInk : colors.text}>
              {n}
            </Text>
          </Pressable>
        ))}
      </Row>
    </View>
  );
}

export default function CheckInScreen() {
  const router = useRouter();
  const add = useStore((s) => s.addCheckIn);
  const [mood, setMood] = useState(3);
  const [energy, setEnergy] = useState(3);
  const [effects, setEffects] = useState<string[]>([]);
  const [note, setNote] = useState('');

  return (
    <Screen
      edges={[]}
      footer={
        <Button
          title="Save check-in"
          onPress={() => {
            add({ mood, energy, sideEffects: effects, note: note.trim() || undefined });
            tap('success');
            router.back();
          }}
        />
      }>
      <Text variant="heading">How are you feeling?</Text>
      <Scale label="Mood" value={mood} onChange={setMood} />
      <Scale label="Energy" value={energy} onChange={setEnergy} />
      <View style={{ gap: space.sm }}>
        <Text variant="caption" color={colors.textSecondary}>
          Side effects today
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {SIDE_EFFECTS.map((s) => (
            <Chip key={s} label={s} selected={effects.includes(s)} onPress={() => setEffects(effects.includes(s) ? effects.filter((x) => x !== s) : [...effects, s])} />
          ))}
        </View>
      </View>
      <Field label="Note" placeholder="Anything worth remembering" multiline value={note} onChangeText={setNote} />
      <Text variant="caption" color={colors.textTertiary}>
        If side effects are severe or don’t go away, contact your doctor.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dot: { flex: 1, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  dotOn: { backgroundColor: colors.accent, borderColor: colors.accent },
});
