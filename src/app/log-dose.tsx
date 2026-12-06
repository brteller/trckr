import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Chip, Field, Row, Screen, Text, tap } from '@/components/ui';
import { DAY_MS, fmtNumber, formatDate, formatTime, INJECTION_SITES, startOfDay } from '@/lib/util';
import { useNow } from '@/lib/useNow';
import { useStore } from '@/store/useStore';
import { colors, space } from '@/theme/tokens';

const DAY_OFFSETS = [0, 1, 2, 3, 4, 5, 6];
const TIMES = ['now', '06:00', '08:00', '10:00', '12:00', '15:00', '18:00', '20:00', '22:00'];

export default function LogDose() {
  const router = useRouter();
  const { protocolId, logId } = useLocalSearchParams<{ protocolId: string; logId?: string }>();
  const protocol = useStore((s) => s.protocols.find((p) => p.id === protocolId));
  const existing = useStore((s) => s.logs.find((l) => l.id === logId));
  const recentSite = useStore((s) => s.logs.find((l) => l.protocolId === protocolId && l.site)?.site);
  const logDose = useStore((s) => s.logDose);
  const updateLog = useStore((s) => s.updateLog);
  const now = useNow();

  const initialOffset = existing ? Math.round((startOfDay().getTime() - startOfDay(new Date(existing.takenAt)).getTime()) / DAY_MS) : 0;
  const [dose, setDose] = useState(String(existing?.dose ?? protocol?.dose ?? ''));
  const [offset, setOffset] = useState(Math.min(6, Math.max(0, initialOffset)));
  const [time, setTime] = useState(existing ? toHHMM(existing.takenAt) : 'now');
  const [site, setSite] = useState<string | undefined>(existing?.site ?? suggestSite(recentSite));
  const [note, setNote] = useState(existing?.note ?? '');

  if (!protocol) return null;

  const save = () => {
    const base = new Date(startOfDay().getTime() - offset * DAY_MS);
    let takenAt: Date;
    if (time === 'now') {
      const n = new Date();
      takenAt = new Date(base.getFullYear(), base.getMonth(), base.getDate(), n.getHours(), n.getMinutes());
    } else {
      const [h, m] = time.split(':').map(Number);
      takenAt = new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m);
    }
    const payload = { dose: parseFloat(dose) || protocol.dose, takenAt: takenAt.toISOString(), site: protocol.trackSites ? site : undefined, note: note.trim() || undefined };
    if (existing) updateLog(existing.id, payload);
    else logDose({ ...payload, protocolId: protocol.id, unit: protocol.unit });
    tap('success');
    router.back();
  };

  return (
    <Screen edges={[]} footer={<Button title={existing ? 'Save' : 'Log dose'} onPress={save} />}>
      <View style={{ gap: 4 }}>
        <Text variant="heading">{protocol.name}</Text>
        <Text variant="caption" color={colors.textSecondary}>
          Planned: {fmtNumber(protocol.dose)} {protocol.unit}
        </Text>
      </View>

      <Field label={`Dose taken (${protocol.unit})`} keyboardType="decimal-pad" value={dose} onChangeText={setDose} />

      <View style={{ gap: space.sm }}>
        <Text variant="caption" color={colors.textSecondary}>
          Day
        </Text>
        <View style={styles.wrap}>
          {DAY_OFFSETS.map((o) => (
            <Chip key={o} label={o === 0 ? 'Today' : o === 1 ? 'Yesterday' : formatDate(new Date(now - o * DAY_MS), { weekday: 'short', day: 'numeric' })} selected={offset === o} onPress={() => setOffset(o)} />
          ))}
        </View>
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="caption" color={colors.textSecondary}>
          Time
        </Text>
        <View style={styles.wrap}>
          {TIMES.map((t) => (
            <Chip key={t} label={t === 'now' ? 'Now' : formatTime(t)} selected={time === t} onPress={() => setTime(t)} />
          ))}
          {!TIMES.includes(time) ? <Chip label={formatTime(time)} selected /> : null}
        </View>
      </View>

      {protocol.trackSites ? (
        <View style={{ gap: space.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="caption" color={colors.textSecondary}>
              Injection site
            </Text>
            {recentSite ? (
              <Text variant="caption" color={colors.textTertiary}>
                Last: {recentSite}
              </Text>
            ) : null}
          </Row>
          <View style={styles.wrap}>
            {INJECTION_SITES.map((s) => (
              <Chip key={s} label={s} selected={site === s} onPress={() => setSite(site === s ? undefined : s)} />
            ))}
          </View>
        </View>
      ) : null}

      <Field label="Note" placeholder="How did it go?" value={note} onChangeText={setNote} />
    </Screen>
  );
}

function suggestSite(last?: string) {
  if (!last) return undefined;
  const i = INJECTION_SITES.indexOf(last);
  return INJECTION_SITES[(i + 1) % INJECTION_SITES.length];
}

const toHHMM = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const styles = StyleSheet.create({ wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
