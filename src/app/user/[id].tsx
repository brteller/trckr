import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { showAlert } from '@/components/Dialog';
import { Avatar, PostCard } from '@/components/PostCard';
import { Button, EmptyState, IconButton, Row, Text } from '@/components/ui';
import { blockUser, getProfile, listPosts, toggleFollow, toggleLike, type FeedPost, type UserProfile } from '@/lib/feed';
import { useStore } from '@/store/useStore';
import { colors, radius, space } from '@/theme/tokens';

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const unit = useStore((s) => s.profile.weightUnit);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, list] = await Promise.all([getProfile(id), listPosts('trending', 1, id)]);
      setProfile(p);
      setPosts(list.posts);
    } catch {
      setMissing(true);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const follow = async () => {
    if (!profile) return;
    setBusy(true);
    const was = profile.isFollowing;
    setProfile({ ...profile, isFollowing: !was, followers: profile.followers + (was ? -1 : 1) });
    try {
      await toggleFollow(id);
    } catch {
      setProfile(profile);
    } finally {
      setBusy(false);
    }
  };

  const more = () =>
    profile &&
    showAlert(`@${profile.user.handle}`, undefined, [
      {
        text: `Block @${profile.user.handle}`,
        style: 'destructive',
        onPress: () =>
          blockUser(id)
            .then(() => {
              showAlert('Blocked', `You won’t see @${profile.user.handle} anymore. Undo this any time in Settings.`);
              router.back();
            })
            .catch(() => showAlert('Couldn’t block this account')),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);

  if (missing) {
    return (
      <View style={styles.center}>
        <EmptyState icon="person-remove" title="Profile unavailable" body="This account doesn’t exist or isn’t visible to you." action="Go back" onAction={() => router.back()} />
      </View>
    );
  }
  if (!profile) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: `@${profile.user.handle}`, headerRight: profile.isMe ? undefined : () => <IconButton icon="ellipsis-horizontal" onPress={more} /> }} />
      <FlatList
        style={{ backgroundColor: colors.bg }}
        contentContainerStyle={styles.list}
        data={posts}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={
          <View style={styles.header}>
            <Avatar name={profile.user.name} color={profile.user.color} uri={profile.user.avatarUrl} size={84} />
            <Text variant="title" center>
              {profile.user.name}
            </Text>
            {profile.user.bio ? (
              <Text color={colors.textSecondary} center>
                {profile.user.bio}
              </Text>
            ) : null}
            <Row gap={space.xxl} style={{ marginTop: space.sm }}>
              <Stat n={profile.posts} label="Posts" />
              <Stat n={profile.followers} label="Followers" />
              <Stat n={profile.following} label="Following" />
            </Row>
            {profile.isMe ? (
              <Button title="Edit profile" variant="secondary" small onPress={() => router.push('/account')} />
            ) : (
              <Button title={profile.isFollowing ? 'Following' : 'Follow'} variant={profile.isFollowing ? 'secondary' : 'primary'} icon={profile.isFollowing ? 'checkmark' : 'person-add'} small loading={busy} onPress={follow} style={{ minWidth: 160 }} />
            )}
          </View>
        }
        ListEmptyComponent={<EmptyState icon="images" title="No posts yet" body={profile.isMe ? 'Share your first milestone from the Community tab.' : 'Nothing shared yet.'} />}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            unit={unit}
            isMine={profile.isMe}
            onLike={async () => {
              setPosts((ps) => ps.map((p) => (p.id === item.id ? { ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) } : p)));
              await toggleLike(item.id).catch(load);
            }}
            onOpen={() => router.push({ pathname: '/post/[id]', params: { id: item.id } })}
            onChanged={load}
          />
        )}
      />
    </>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text variant="heading">{n.toLocaleString()}</Text>
      <Text variant="caption" color={colors.textSecondary}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  list: { padding: space.xl, gap: space.md, paddingBottom: 80, maxWidth: 680, width: '100%', alignSelf: 'center' },
  header: { alignItems: 'center', gap: space.md, paddingVertical: space.lg, marginBottom: space.md, borderRadius: radius.lg },
});
