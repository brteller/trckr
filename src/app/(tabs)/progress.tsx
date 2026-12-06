import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { showAlert } from '@/components/Dialog';
import { Bar, LineChart } from '@/components/charts';
import { Button, Card, Divider, Field, ListItem, Row, Screen, SectionHeader, Segmented, Text, tap } from '@/components/ui';
import { adherenceRate } from '@/lib/schedule';
import { useNow } from '@/lib/useNow';
import { useProGate } from '@/lib/usePro';
import { DAY_MS, fmtWeight, formatDate, fromDisplayWeight, toDisplayWeight } from '@/lib/util';
import { photoSource } from '@/lib/sync';
import { useStore } from '@/store/useStore';
import { colors, radius, space } from '@/theme/tokens';

type Range = '30' | '90' | 'all';

export default function Progress() {
  const router = useRouter();
  const profile = useStore((s) => s.profile);
  const weights = useStore((s) => s.weights);
  const photos = useStore((s) => s.photos);
  const checkIns = useStore((s) => s.checkIns);
  const protocols = useStore((s) => s.protocols);
  const logs = useStore((s) => s.logs);
  const isPro = useStore((s) => s.isPro);
  const addWeight = useStore((s) => s.addWeight);
  const deleteWeight = useStore((s) => s.deleteWeight);
  const addPhoto = useStore((s) => s.addPhoto);
  const deletePhoto = useStore((s) => s.deletePhoto);
  const gate = useProGate();

  const [input, setInput] = useState('');
  const [range, setRange] = useState<Range>('90');
  const unit = profile.weightUnit;
  const now = useNow();

  const shown = useMemo(() => {
    if (range === 'all') return weights;
    const cutoff = now - Number(range) * DAY_MS;
    return weights.filter((w) => new Date(w.date).getTime() >= cutoff);
  }, [weights, range, now]);

  const latest = weights[weights.length - 1];
  const start = profile.startWeightKg ?? weights[0]?.kg;
  const goal = profile.goalWeightKg;
  const lost = latest && start ? start - latest.kg : 0;
  const toGoal = goal && start && start !== goal ? Math.max(0, Math.min(1, (start - (latest?.kg ?? start)) / (start - goal))) : null;
  const adherence = adherenceRate(protocols, logs);

  const save = () => {
    const v = parseFloat(input);
    if (!(v > 0)) return;
    addWeight(fromDisplayWeight(v, unit));
    setInput('');
    tap('success');
  };

  const pickPhoto = async () => {
    if (!gate('photos')) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [3, 4] });
    if (!res.canceled && res.assets[0]) addPhoto(res.assets[0].uri);
  };

  const first = photos[0];
  const last = photos[photos.length - 1];

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="title">Progress</Text>
        <Button title="Share" icon="share-social" small variant="secondary" onPress={() => router.push('/post/new')} />
      </Row>

      <Row gap={space.md}>
        <Metric label="Current" value={latest ? fmtWeight(latest.kg, unit) : '—'} />
        <Metric label="Change" value={latest && start ? `${lost >= 0 ? '−' : '+'}${fmtWeight(Math.abs(lost), unit)}` : '—'} accent={lost > 0} />
        <Metric label="Adherence" value={adherence === null ? '—' : `${Math.round(adherence * 100)}%`} />
      </Row>

      <Card style={{ gap: space.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="bodyStrong">Weight</Text>
          <View style={{ width: 170 }}>
            <Segmented
              options={[
                { label: '30d', value: '30' as Range },
                { label: '90d', value: '90' as Range },
                { label: 'All', value: 'all' as Range },
              ]}
              value={range}
              onChange={setRange}
            />
          </View>
        </Row>
        <LineChart data={shown.map((w) => ({ x: new Date(w.date).getTime(), y: toDisplayWeight(w.kg, unit) }))} showDots={shown.length < 20} />
        {toGoal !== null && goal ? (
          <View style={{ gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="caption" color={colors.textSecondary}>
                Goal {fmtWeight(goal, unit, 0)}
              </Text>
              <Text variant="caption" color={colors.accent}>
                {Math.round(toGoal * 100)}%
              </Text>
            </Row>
            <Bar value={toGoal} />
          </View>
        ) : null}
        <Row>
          <View style={{ flex: 1 }}>
            <Field placeholder={`Today’s weight (${unit})`} keyboardType="decimal-pad" value={input} onChangeText={setInput} onSubmitEditing={save} returnKeyType="done" />
          </View>
          <Button title="Log" small onPress={save} disabled={!(parseFloat(input) > 0)} />
        </Row>
      </Card>

      <View style={{ gap: space.md }}>
        <SectionHeader title="Photos" action="Add" onAction={pickPhoto} />
        {photos.length >= 2 && isPro ? (
          <Card style={{ gap: space.md }}>
            <Text variant="bodyStrong">Before and after</Text>
            <Row gap={space.sm}>
              {[first, last].map((p, i) => (
                <View key={p.id} style={{ flex: 1, gap: 6 }}>
                  <Image source={photoSource(p)} style={styles.compare} contentFit="cover" />
                  <Text variant="caption" color={colors.textSecondary} center>
                    {i === 0 ? 'Start' : 'Latest'} · {formatDate(p.date)}
                  </Text>
                </View>
              ))}
            </Row>
          </Card>
        ) : null}
        {photos.length === 0 ? (
          <Card onPress={pickPhoto}>
            <Row>
              <Ionicons name="camera" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">Add a progress photo</Text>
                <Text variant="caption" color={colors.textSecondary}>
                  Private by default. Compare start vs now anytime.
                </Text>
              </View>
              {!isPro ? <Ionicons name="lock-closed" size={16} color={colors.textTertiary} /> : null}
            </Row>
          </Card>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {photos
              .slice()
              .reverse()
              .map((p) => (
                <Pressable
                  key={p.id}
                  onLongPress={() =>
                    showAlert('Delete photo?', undefined, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => deletePhoto(p.id) },
                    ])
                  }>
                  <Image source={photoSource(p)} style={styles.thumb} contentFit="cover" />
                  <Text variant="micro" color={colors.textTertiary} center style={{ marginTop: 4 }}>
                    {formatDate(p.date)}
                  </Text>
                </Pressable>
              ))}
          </ScrollView>
        )}
      </View>

      <View style={{ gap: space.md }}>
        <SectionHeader title="Check-ins" action="New" onAction={() => router.push('/check-in')} />
        {checkIns.length === 0 ? (
          <Text variant="caption" color={colors.textSecondary}>
            Log mood, energy and side effects to spot patterns over time.
          </Text>
        ) : (
          <Card style={{ paddingVertical: space.xs }}>
            {checkIns.slice(0, 5).map((c, i) => (
              <View key={c.id}>
                {i > 0 ? <Divider /> : null}
                <ListItem
                  icon={c.mood >= 4 ? 'happy' : c.mood >= 3 ? 'remove-circle' : 'sad'}
                  iconColor={c.mood >= 4 ? colors.accent : c.mood >= 3 ? colors.amber : colors.danger}
                  title={`Mood ${c.mood}/5 · Energy ${c.energy}/5`}
                  subtitle={`${formatDate(c.date)}${c.sideEffects.length ? ' · ' + c.sideEffects.join(', ') : ''}`}
                />
              </View>
            ))}
          </Card>
        )}
      </View>

      {weights.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title="Weight log" />
          <Card style={{ paddingVertical: space.xs }}>
            {weights
              .slice()
              .reverse()
              .slice(0, 10)
              .map((w, i) => (
                <View key={w.id}>
                  {i > 0 ? <Divider /> : null}
                  <ListItem
                    title={fmtWeight(w.kg, unit)}
                    subtitle={formatDate(w.date, { weekday: 'short', month: 'short', day: 'numeric' })}
                    onPress={() =>
                      showAlert('Delete entry?', undefined, [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => deleteWeight(w.id) },
                      ])
                    }
                    right={<Ionicons name="ellipsis-horizontal" size={18} color={colors.textTertiary} />}
                  />
                </View>
              ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <Card style={{ flex: 1, gap: 4, padding: space.md }}>
      <Text variant="micro" color={colors.textTertiary}>
        {label.toUpperCase()}
      </Text>
      <Text variant="bodyStrong" color={accent ? colors.accent : colors.text} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 96, height: 128, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  compare: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
});
