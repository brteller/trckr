import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PostCard } from '@/components/PostCard';
import { Button, EmptyState, IconButton, Row, Segmented, Text } from '@/components/ui';
import { isOffline } from '@/lib/api';
import { listPosts, toggleLike, unreadActivity, type FeedPost, type FeedTab } from '@/lib/feed';
import { useMe } from '@/lib/useMe';
import { useRequireAccount } from '@/lib/useRequireAccount';
import { useAuth } from '@/store/useAuth';
import { useStore } from '@/store/useStore';
import { colors, radius, space } from '@/theme/tokens';

export default function Feed() {
  const router = useRouter();
  const me = useMe();
  const signedIn = useAuth((s) => Boolean(s.token));
  const requireAccount = useRequireAccount();
  const unit = useStore((s) => s.profile.weightUnit);
  const [tab, setTab] = useState<FeedTab>('trending');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const req = useRef(0);

  const load = useCallback(async () => {
    const id = ++req.current;
    try {
      const res = await listPosts(tab, 1);
      if (id !== req.current) return;
      setPosts(res.posts);
      setHasMore(res.hasMore);
      setPage(1);
      setError(null);
    } catch (e) {
      if (id === req.current) setError(isOffline(e) ? 'You’re offline. Pull to retry.' : 'Couldn’t load the feed. Pull to retry.');
    } finally {
      if (id === req.current) setLoading(false);
    }
    unreadActivity().then(setUnread).catch(() => {});
  }, [tab]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const loadMore = async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await listPosts(tab, page + 1);
      setPosts((ps) => [...ps, ...res.posts.filter((p) => !ps.some((x) => x.id === p.id))]);
      setHasMore(res.hasMore);
      setPage(page + 1);
    } catch {
      // try again on next scroll
    } finally {
      setLoadingMore(false);
    }
  };

  const like = async (id: string) => {
    if (!requireAccount()) return;
    setPosts((ps) => ps.map((p) => (p.id === id ? { ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) } : p)));
    try {
      const r = await toggleLike(id);
      setPosts((ps) => ps.map((p) => (p.id === id ? { ...p, likedByMe: r.liked, likes: r.likes } : p)));
    } catch {
      load();
    }
  };

  const changeTab = (t: FeedTab) => {
    if (t !== 'trending' && !requireAccount()) return;
    setLoading(true);
    setPosts([]);
    setTab(t);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.list}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.accent}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: space.lg, marginBottom: space.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="title">Community</Text>
              <Row gap={space.sm}>
                {signedIn ? (
                  <View>
                    <IconButton icon="notifications-outline" onPress={() => router.push('/activity')} />
                    {unread > 0 ? <View style={styles.dot} /> : null}
                  </View>
                ) : null}
                <IconButton icon="add" filled onPress={() => requireAccount() && router.push('/post/new')} />
              </Row>
            </Row>
            {!signedIn ? (
              <Pressable onPress={requireAccount} style={styles.banner}>
                <Ionicons name="sparkles" size={18} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">You’re viewing a preview</Text>
                  <Text variant="caption" color={colors.textSecondary}>
                    Create a free account to see the live community and share your own progress.
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
              </Pressable>
            ) : null}
            <Segmented
              options={[
                { label: 'Trending', value: 'trending' as FeedTab },
                { label: 'Following', value: 'following' as FeedTab },
                { label: 'My posts', value: 'mine' as FeedTab },
              ]}
              value={tab}
              onChange={changeTab}
            />
            {error ? (
              <Text variant="caption" color={colors.amber} center>
                {error}
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: space.md }}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={styles.skeleton} />
              ))}
            </View>
          ) : error ? (
            <EmptyState icon="cloud-offline" title="Can’t reach the community" body="Check your connection and try again." action="Retry" onAction={load} />
          ) : (
            <EmptyState
              icon="people"
              title={tab === 'following' ? 'Nothing here yet' : tab === 'mine' ? 'Share your first win' : 'Be the first to share'}
              body={
                tab === 'following'
                  ? 'Follow people from Trending to fill this feed.'
                  : 'Post a milestone, a check-in or a before and after. You choose exactly what to show.'
              }
              action={tab === 'following' ? 'Browse trending' : 'Share progress'}
              onAction={() => (tab === 'following' ? changeTab('trending') : requireAccount() && router.push('/post/new'))}
            />
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator color={colors.accent} style={{ marginVertical: space.lg }} />
          ) : !signedIn && posts.length ? (
            <Button title="Join the community" onPress={requireAccount} style={{ marginTop: space.md }} />
          ) : undefined
        }
        renderItem={({ item }) => (
          <PostCard
            post={item}
            unit={unit}
            isMine={item.author.id === me.id}
            onLike={() => like(item.id)}
            onOpen={() => router.push({ pathname: '/post/[id]', params: { id: item.id } })}
            onAuthor={signedIn ? () => router.push({ pathname: '/user/[id]', params: { id: item.author.id } }) : requireAccount}
            onChanged={load}
          />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.xl, paddingBottom: 120, gap: space.md, maxWidth: 680, width: '100%', alignSelf: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.accentDim, borderWidth: 1, borderColor: 'rgba(110,242,192,0.25)' },
  dot: { position: 'absolute', top: 6, right: 6, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.bg },
  skeleton: { height: 180, borderRadius: radius.lg, backgroundColor: colors.surface, opacity: 0.6 },
});
