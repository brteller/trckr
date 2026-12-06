import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PostCard } from '@/components/PostCard';
import { EmptyState, IconButton, Row, Segmented, Text } from '@/components/ui';
import { listPosts, toggleLike, type FeedPost, type FeedTab } from '@/lib/feed';
import { useMe } from '@/lib/useMe';
import { useStore } from '@/store/useStore';
import { colors, space } from '@/theme/tokens';

export default function Feed() {
  const router = useRouter();
  const me = useMe();
  const unit = useStore((s) => s.profile.weightUnit);
  const [tab, setTab] = useState<FeedTab>('trending');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setPosts(await listPosts(tab, me));
    } catch {
      // keep current posts on network error
    }
  }, [tab, me]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const like = async (id: string) => {
    setPosts((ps) => ps.map((p) => (p.id === id ? { ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) } : p)));
    await toggleLike(id).catch(load);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: space.xl, paddingBottom: 120, gap: space.md }}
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
              <IconButton icon="add" filled onPress={() => router.push('/post/new')} />
            </Row>
            <Segmented
              options={[
                { label: 'Trending', value: 'trending' as FeedTab },
                { label: 'Following', value: 'following' as FeedTab },
                { label: 'My posts', value: 'mine' as FeedTab },
              ]}
              value={tab}
              onChange={setTab}
            />
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="people"
            title={tab === 'mine' ? 'Share your first win' : 'Nothing here yet'}
            body={tab === 'mine' ? 'Post a milestone, a check-in or a before and after. You choose exactly what to show.' : 'Follow people from Trending to fill this feed.'}
            action={tab === 'mine' ? 'Share progress' : undefined}
            onAction={() => router.push('/post/new')}
          />
        }
        renderItem={({ item }) => (
          <PostCard post={item} unit={unit} isMine={item.author.id === me.id} onLike={() => like(item.id)} onOpen={() => router.push({ pathname: '/post/[id]', params: { id: item.id } })} onChanged={load} />
        )}
      />
    </SafeAreaView>
  );
}
