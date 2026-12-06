import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { showAlert } from '@/components/Dialog';
import { PostCard } from '@/components/PostCard';
import { Button, Card, Chip, Field, Row, Screen, SectionHeader, Text } from '@/components/ui';
import { createPost, type FeedPost } from '@/lib/feed';
import { moderateText } from '@/lib/moderation';
import { adherenceStreak } from '@/lib/schedule';
import { useMe } from '@/lib/useMe';
import { useNow } from '@/lib/useNow';
import { useRequireAccount } from '@/lib/useRequireAccount';
import { DAY_MS, fmtWeight } from '@/lib/util';
import { useStore } from '@/store/useStore';
import { colors, radius, space } from '@/theme/tokens';

export default function NewPost() {
  const router = useRouter();
  const me = useMe();
  const requireAccount = useRequireAccount();
  const profile = useStore((s) => s.profile);
  const weights = useStore((s) => s.weights);
  const protocols = useStore((s) => s.protocols);
  const logs = useStore((s) => s.logs);
  const photos = useStore((s) => s.photos);
  const updateProfile = useStore((s) => s.updateProfile);
  const now = useNow();

  const latest = weights[weights.length - 1];
  const start = profile.startWeightKg;
  const change = latest && start ? latest.kg - start : undefined;
  const firstDate = [...protocols.map((p) => p.startDate + 'T00:00:00'), ...weights.map((w) => w.date)].sort()[0];
  const weeks = firstDate ? Math.max(1, Math.floor((now - new Date(firstDate).getTime()) / (7 * DAY_MS))) : undefined;
  const streak = adherenceStreak(protocols, logs);

  const milestones = useMemo(() => {
    const m: string[] = [];
    if (change !== undefined && change < 0) {
      const amt = Math.round(Math.abs(profile.weightUnit === 'lb' ? change / 0.45359237 : change));
      if (amt >= 1) m.push(`${amt} ${profile.weightUnit} down`);
    }
    if (weeks) m.push(`${weeks} weeks in`);
    if (streak >= 3) m.push(`${streak}-day streak`);
    return m;
  }, [change, weeks, streak, profile.weightUnit]);

  const [caption, setCaption] = useState('');
  const [milestone, setMilestone] = useState<string | undefined>(milestones[0]);
  const [showWeight, setShowWeight] = useState(change !== undefined);
  const [showWeeks, setShowWeeks] = useState(Boolean(weeks));
  const [showStreak, setShowStreak] = useState(streak > 0);
  const [showCompounds, setShowCompounds] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(Boolean(profile.acceptedCommunityTermsAt));

  const compounds = protocols.filter((p) => p.active && p.compoundId).map((p) => p.compoundId!) as string[];

  const draft: FeedPost = {
    id: 'preview',
    author: me,
    createdAt: new Date().toISOString(),
    caption: caption.trim(),
    photoUri,
    milestone,
    weightChangeKg: showWeight ? change : undefined,
    weeks: showWeeks ? weeks : undefined,
    streak: showStreak && streak > 0 ? streak : undefined,
    compounds: showCompounds && compounds.length ? compounds : undefined,
    likes: 0,
    comments: 0,
    likedByMe: false,
  };

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [4, 5] });
    if (!res.canceled && res.assets[0]) setPhotoUri(res.assets[0].uri);
  };

  const post = async () => {
    if (!requireAccount()) return;
    const check = moderateText(caption);
    if (!check.ok) {
      showAlert('Can’t post this', check.reason);
      return;
    }
    if (!agreed) {
      showAlert('Community rules', 'Please agree to the community rules to post.');
      return;
    }
    setBusy(true);
    try {
      if (!profile.acceptedCommunityTermsAt) updateProfile({ acceptedCommunityTermsAt: new Date().toISOString() });
      const { id: _id, author: _a, createdAt: _c, likes: _l, comments: _cm, likedByMe: _lb, ...rest } = draft;
      await createPost(rest);
      router.back();
    } catch (e) {
      showAlert('Couldn’t post', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={[]} footer={<Button title="Post to community" icon="send" loading={busy} onPress={post} disabled={!caption.trim() && !milestone && !photoUri} />}>
      {milestones.length ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title="Milestone" />
          <View style={styles.wrap}>
            {milestones.map((m) => (
              <Chip key={m} label={m} icon="trophy" selected={milestone === m} onPress={() => setMilestone(milestone === m ? undefined : m)} />
            ))}
          </View>
        </View>
      ) : null}

      <Field label="Caption" placeholder="How’s it going? What’s working?" multiline value={caption} onChangeText={setCaption} maxLength={500} />

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Photo" />
        {photoUri ? (
          <Pressable onPress={() => setPhotoUri(undefined)}>
            <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" />
            <Text variant="caption" color={colors.textTertiary} center style={{ marginTop: 6 }}>
              Tap to remove
            </Text>
          </Pressable>
        ) : (
          <Row gap={space.sm}>
            <Button title="Choose photo" icon="image" variant="secondary" small onPress={pick} />
            {photos.length ? <Button title="Latest progress photo" variant="secondary" small onPress={() => setPhotoUri(photos[photos.length - 1].uri)} /> : null}
          </Row>
        )}
      </View>

      <Card style={{ gap: space.md }}>
        <Text variant="bodyStrong">What to show</Text>
        <Toggle label={change !== undefined ? `Weight change (${change < 0 ? '−' : '+'}${fmtWeight(Math.abs(change), profile.weightUnit)})` : 'Weight change (no data yet)'} value={showWeight && change !== undefined} onChange={setShowWeight} disabled={change === undefined} />
        <Toggle label={weeks ? `Weeks on protocol (${weeks})` : 'Weeks on protocol'} value={showWeeks && !!weeks} onChange={setShowWeeks} disabled={!weeks} />
        <Toggle label={`Dose streak (${streak} days)`} value={showStreak && streak > 0} onChange={setShowStreak} disabled={streak === 0} />
        <Toggle label="Compounds I’m using" value={showCompounds} onChange={setShowCompounds} disabled={!compounds.length} />
        <Text variant="caption" color={colors.textTertiary}>
          Doses and schedules are never shared.
        </Text>
      </Card>

      <View style={{ gap: space.sm }}>
        <SectionHeader title="Preview" />
        <PostCard post={draft} unit={profile.weightUnit} isMine onLike={() => {}} onChanged={() => {}} />
      </View>

      {!profile.acceptedCommunityTermsAt ? (
        <Pressable onPress={() => setAgreed(!agreed)} style={[styles.agree, agreed && { borderColor: colors.accent }]}>
          <Ionicons name={agreed ? 'checkbox' : 'square-outline'} size={22} color={agreed ? colors.accent : colors.textSecondary} />
          <Text variant="caption" style={{ flex: 1 }} color={colors.textSecondary}>
            I agree to the community rules: no selling or sourcing, no contact info or links, no nudity, no harassment, and no medical advice to others. Violations get removed and accounts banned.
          </Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

function Toggle({ label, value, onChange, disabled }: { label: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between', opacity: disabled ? 0.4 : 1 }}>
      <Text style={{ flex: 1 }}>{label}</Text>
      <Switch value={value} disabled={disabled} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.elevated }} thumbColor="#fff" />
    </Row>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  photo: { width: '100%', aspectRatio: 4 / 5, borderRadius: radius.md },
  agree: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start', padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
});
