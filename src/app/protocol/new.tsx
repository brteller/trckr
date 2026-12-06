import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Button, Card, Chip, Field, Row, Screen, Segmented, Text, tap } from '@/components/ui';
import { getCompound, LIBRARY, type DoseUnit } from '@/data/library';
import { FREE_PROTOCOL_LIMIT, useProGate } from '@/lib/usePro';
import { formatTime, PROTOCOL_COLORS, toDateKey } from '@/lib/util';
import type { ScheduleKind } from '@/store/types';
import { useStore } from '@/store/useStore';
import { colors, radius, space } from '@/theme/tokens';

const UNITS: DoseUnit[] = ['mg', 'mcg', 'IU', 'units', 'mL'];
const INTERVALS = [
  { label: 'Daily', days: 1 },
  { label: 'Every other day', days: 2 },
  { label: 'Every 3 days', days: 3 },
  { label: 'Weekly', days: 7 },
  { label: 'Every 2 weeks', days: 14 },
];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const TIMES = ['06:00', '07:00', '08:00', '09:00', '10:00', '12:00', '15:00', '18:00', '20:00', '21:00', '22:00'];

export default function NewProtocol() {
  const router = useRouter();
  const params = useLocalSearchParams<{ compoundId?: string; id?: string }>();
  const protocols = useStore((s) => s.protocols);
  const isPro = useStore((s) => s.isPro);
  const reminderTime = useStore((s) => s.profile.reminderTime);
  const upsert = useStore((s) => s.upsertProtocol);
  const gate = useProGate();

  const existing = protocols.find((p) => p.id === params.id);
  const initialCompound = getCompound(existing?.compoundId ?? params.compoundId);

  const [compoundId, setCompoundId] = useState<string | null>(existing?.compoundId ?? initialCompound?.id ?? null);
  const [customName, setCustomName] = useState(existing && !existing.compoundId ? existing.name : '');
  const [search, setSearch] = useState('');
  const [dose, setDose] = useState(existing ? String(existing.dose) : '');
  const [unit, setUnit] = useState<DoseUnit>(existing?.unit ?? initialCompound?.defaultUnit ?? 'mg');
  const [syringeUnits, setSyringeUnits] = useState(existing?.syringeUnits ? String(existing.syringeUnits) : '');
  const [kind, setKind] = useState<ScheduleKind>(existing?.schedule.kind === 'weekdays' ? 'weekdays' : 'interval');
  const [intervalDays, setIntervalDays] = useState(existing?.schedule.intervalDays ?? (initialCompound?.category === 'GLP-1 / metabolic' && initialCompound.halfLifeHours && initialCompound.halfLifeHours > 48 ? 7 : 1));
  const [weekdays, setWeekdays] = useState<number[]>(existing?.schedule.weekdays ?? [1, 3, 5]);
  const [time, setTime] = useState(existing?.time ?? reminderTime);
  const [startDate, setStartDate] = useState(existing?.startDate ?? toDateKey());
  const [trackSites, setTrackSites] = useState(existing?.trackSites ?? true);
  const [notes, setNotes] = useState(existing?.notes ?? '');

  const compound = getCompound(compoundId);
  const name = compound?.name ?? customName.trim();
  const doseNum = parseFloat(dose);
  const valid = name.length > 0 && doseNum > 0 && (kind !== 'weekdays' || weekdays.length > 0);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? LIBRARY.filter((c) => c.name.toLowerCase().includes(q) || c.aka?.toLowerCase().includes(q)) : LIBRARY.slice(0, 8);
  }, [search]);

  const save = () => {
    if (!existing && protocols.length >= FREE_PROTOCOL_LIMIT && !isPro) {
      if (!gate('protocol_limit')) return;
    }
    upsert({
      id: existing?.id,
      compoundId,
      name,
      dose: doseNum,
      unit,
      syringeUnits: parseFloat(syringeUnits) > 0 ? parseFloat(syringeUnits) : undefined,
      schedule: kind === 'weekdays' ? { kind, weekdays } : { kind: 'interval', intervalDays },
      time,
      startDate,
      color: existing?.color ?? PROTOCOL_COLORS[protocols.length % PROTOCOL_COLORS.length],
      active: existing?.active ?? true,
      trackSites,
      notes: notes.trim() || undefined,
    });
    tap('success');
    router.back();
  };

  return (
    <Screen edges={[]} footer={<Button title={existing ? 'Save changes' : 'Add protocol'} disabled={!valid} onPress={save} />}>
      <View style={{ gap: space.md }}>
        <Text variant="heading">Compound</Text>
        {compound ? (
          <Card>
            <Row>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{compound.name}</Text>
                <Text variant="caption" color={colors.textSecondary}>
                  {compound.category} · half-life {compound.halfLifeNote.toLowerCase()}
                </Text>
              </View>
              <Pressable onPress={() => setCompoundId(null)} hitSlop={8}>
                <Text variant="caption" color={colors.accent}>
                  Change
                </Text>
              </Pressable>
            </Row>
          </Card>
        ) : (
          <>
            <Field placeholder="Search library" value={search} onChangeText={setSearch} autoCorrect={false} />
            <View style={styles.wrap}>
              {results.map((c) => (
                <Chip
                  key={c.id}
                  label={c.name}
                  onPress={() => {
                    setCompoundId(c.id);
                    setUnit(c.defaultUnit);
                    if (c.halfLifeHours && c.halfLifeHours > 48) setIntervalDays(7);
                  }}
                />
              ))}
            </View>
            <Field label="Or enter a custom name" placeholder="e.g. My Rx" value={customName} onChangeText={setCustomName} />
          </>
        )}
      </View>

      <View style={{ gap: space.md }}>
        <Text variant="heading">Dose</Text>
        <Text variant="caption" color={colors.textSecondary}>
          Enter the dose your prescriber or plan specifies. Trckr records it; it doesn’t suggest doses.
        </Text>
        <Row>
          <View style={{ flex: 1 }}>
            <Field placeholder="0.25" keyboardType="decimal-pad" value={dose} onChangeText={setDose} />
          </View>
        </Row>
        <View style={styles.wrap}>
          {UNITS.map((u) => (
            <Chip key={u} label={u} selected={unit === u} onPress={() => setUnit(u)} />
          ))}
        </View>
        {unit !== 'units' ? (
          <Field label="Syringe units (optional)" placeholder="e.g. 10" keyboardType="decimal-pad" value={syringeUnits} onChangeText={setSyringeUnits} hint="If you draw by syringe markings, note them here so they show next to each dose." />
        ) : null}
      </View>

      <View style={{ gap: space.md }}>
        <Text variant="heading">Schedule</Text>
        <Segmented
          options={[
            { label: 'Repeat every', value: 'interval' as ScheduleKind },
            { label: 'Specific days', value: 'weekdays' as ScheduleKind },
          ]}
          value={kind}
          onChange={setKind}
        />
        {kind === 'interval' ? (
          <View style={styles.wrap}>
            {INTERVALS.map((i) => (
              <Chip key={i.days} label={i.label} selected={intervalDays === i.days} onPress={() => setIntervalDays(i.days)} />
            ))}
          </View>
        ) : (
          <Row gap={space.sm} style={{ justifyContent: 'space-between' }}>
            {WEEKDAYS.map((d, i) => {
              const on = weekdays.includes(i);
              return (
                <Pressable
                  key={i}
                  onPress={() => {
                    tap();
                    setWeekdays(on ? weekdays.filter((x) => x !== i) : [...weekdays, i]);
                  }}
                  style={[styles.day, on && styles.dayOn]}>
                  <Text variant="bodyStrong" color={on ? colors.accentInk : colors.text}>
                    {d}
                  </Text>
                </Pressable>
              );
            })}
          </Row>
        )}
        <Text variant="caption" color={colors.textSecondary}>
          Reminder time
        </Text>
        <View style={styles.wrap}>
          {TIMES.map((t) => (
            <Chip key={t} label={formatTime(t)} selected={time === t} onPress={() => setTime(t)} />
          ))}
        </View>
        <Field label="Start date (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} autoCorrect={false} />
      </View>

      <Card>
        <Row>
          <Ionicons name="body" size={20} color={colors.violet} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Track injection sites</Text>
            <Text variant="caption" color={colors.textSecondary}>
              Rotate sites and see where you last injected
            </Text>
          </View>
          <Switch value={trackSites} onValueChange={setTrackSites} trackColor={{ true: colors.accent, false: colors.elevated }} thumbColor="#fff" />
        </Row>
      </Card>

      <Field label="Notes" placeholder="Anything to remember" multiline value={notes} onChangeText={setNotes} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  day: { width: 42, height: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  dayOn: { backgroundColor: colors.accent, borderColor: colors.accent },
});
