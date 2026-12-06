import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';

import { showAlert } from '@/components/Dialog';
import { Badge, Row, Text, tap } from '@/components/ui';
import { getCompound } from '@/data/library';
import { blockUser, deletePost, reportPost, SignInRequired, type FeedPost } from '@/lib/feed';
import { fmtWeight, timeAgo } from '@/lib/util';
import type { WeightUnit } from '@/store/types';
import { colors, radius, space } from '@/theme/tokens';

export function Avatar({ name, color, size = 40, uri }: { name: string; color: string; size?: number; uri?: string | null }) {
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceAlt }} contentFit="cover" />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + '33', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color + '66' }}>
      <Text variant="bodyStrong" color={color} style={{ fontSize: size * 0.4 }}>
        {name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
}

export function PostCard({
  post,
  unit,
  isMine,
  onLike,
  onOpen,
  onAuthor,
  onChanged,
}: {
  post: FeedPost;
  unit: WeightUnit;
  isMine: boolean;
  onLike: () => void;
  onOpen?: () => void;
  onAuthor?: () => void;
  onChanged: () => void;
}) {
  const run = (fn: () => Promise<unknown>, success?: string) => () =>
    fn()
      .then(() => {
        if (success) showAlert(success);
        onChanged();
      })
      .catch((e) => showAlert(e instanceof SignInRequired ? 'Create an account' : 'Couldn’t do that', e instanceof Error ? e.message : undefined));

  const more = () => {
    if (isMine) {
      showAlert('Your post', undefined, [
        { text: 'Delete post', style: 'destructive', onPress: run(() => deletePost(post.id)) },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }
    showAlert(`@${post.author.handle}`, undefined, [
      {
        text: 'Report post',
        onPress: () =>
          showAlert('Why are you reporting this?', undefined, [
            { text: 'Selling or sourcing', onPress: run(() => reportPost(post.id, 'selling'), 'Thanks for reporting. Our team will review it.') },
            { text: 'Nudity or sexual content', onPress: run(() => reportPost(post.id, 'nudity'), 'Thanks for reporting. Our team will review it.') },
            { text: 'Harassment or hate', onPress: run(() => reportPost(post.id, 'harassment'), 'Thanks for reporting. Our team will review it.') },
            { text: 'Dangerous medical claims', onPress: run(() => reportPost(post.id, 'medical'), 'Thanks for reporting. Our team will review it.') },
            { text: 'Spam', onPress: run(() => reportPost(post.id, 'spam'), 'Thanks for reporting. Our team will review it.') },
            { text: 'Cancel', style: 'cancel' },
          ]),
      },
      { text: `Block @${post.author.handle}`, style: 'destructive', onPress: run(() => blockUser(post.author.id), `You won’t see @${post.author.handle} anymore.`) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const stats: { icon: keyof typeof Ionicons.glyphMap; label: string; color: string }[] = [];
  if (post.weightChangeKg != null) stats.push({ icon: 'trending-down', label: `${post.weightChangeKg < 0 ? '−' : '+'}${fmtWeight(Math.abs(post.weightChangeKg), unit)}`, color: colors.accent });
  if (post.weeks) stats.push({ icon: 'calendar', label: `${post.weeks} wk`, color: colors.violet });
  if (post.streak) stats.push({ icon: 'flame', label: `${post.streak}-day streak`, color: colors.amber });

  return (
    <Pressable onPress={onOpen} disabled={!onOpen}>
      <LinearGradient colors={['#15181F', '#111318']} style={styles.card}>
        <Row>
          <Pressable onPress={onAuthor} disabled={!onAuthor} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Avatar name={post.author.name} color={post.author.color} uri={post.author.avatarUrl} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{post.author.name}</Text>
              <Text variant="caption" color={colors.textTertiary}>
                @{post.author.handle} · {timeAgo(post.createdAt)}
              </Text>
            </View>
          </Pressable>
          <Pressable onPress={more} hitSlop={10} accessibilityLabel="Post options">
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textTertiary} />
          </Pressable>
        </Row>

        {post.milestone ? (
          <LinearGradient colors={['rgba(110,242,192,0.18)', 'rgba(76,201,240,0.08)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.milestone}>
            <Ionicons name="trophy" size={18} color={colors.accent} />
            <Text variant="bodyStrong" color={colors.accent}>
              {post.milestone}
            </Text>
          </LinearGradient>
        ) : null}

        {post.caption ? <Text>{post.caption}</Text> : null}

        {post.photoUri ? <Image source={{ uri: post.photoUri }} style={styles.photo} contentFit="cover" /> : null}

        {stats.length ? (
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {stats.map((s) => (
              <View key={s.label} style={styles.stat}>
                <Ionicons name={s.icon} size={14} color={s.color} />
                <Text variant="caption">{s.label}</Text>
              </View>
            ))}
          </Row>
        ) : null}

        {post.compounds?.length ? (
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {post.compounds.map((id) => (
              <Badge key={id} label={getCompound(id)?.name ?? id} tone="neutral" />
            ))}
          </Row>
        ) : null}

        <Row gap={space.xl} style={{ paddingTop: space.xs }}>
          <Pressable
            onPress={() => {
              tap();
              onLike();
            }}
            hitSlop={8}
            style={styles.action}>
            <Ionicons name={post.likedByMe ? 'heart' : 'heart-outline'} size={22} color={post.likedByMe ? '#FF6B9A' : colors.textSecondary} />
            <Text variant="caption" color={colors.textSecondary}>
              {post.likes}
            </Text>
          </Pressable>
          <Pressable onPress={onOpen} hitSlop={8} style={styles.action}>
            <Ionicons name="chatbubble-outline" size={20} color={colors.textSecondary} />
            <Text variant="caption" color={colors.textSecondary}>
              {post.comments}
            </Text>
          </Pressable>
        </Row>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.md, borderWidth: 1, borderColor: colors.border },
  milestone: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md },
  photo: { width: '100%', aspectRatio: 4 / 5, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
