import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/PostCard';
import { EmptyState, Text } from '@/components/ui';
import { listActivity, type ActivityItem } from '@/lib/feed';
import { timeAgo } from '@/lib/util';
import { colors, radius, space } from '@/theme/tokens';

const VERB: Record<string, string> = { like: 'liked your post', comment: 'commented on your post', follow: 'started following you' };

export default function Activity() {
  const router = useRouter();
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setItems(await listActivity().catch(() => []));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.list}
      data={items ?? []}
      keyExtractor={(i) => i.id}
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
      ListEmptyComponent={items ? <EmptyState icon="notifications-outline" title="No activity yet" body="Likes, comments and new followers show up here." /> : undefined}
      renderItem={({ item }) => (
        <Pressable
          onPress={() =>
            item.postId
              ? router.push({ pathname: '/post/[id]', params: { id: item.postId } })
              : item.actor && router.push({ pathname: '/user/[id]', params: { id: item.actor.id } })
          }
          style={({ pressed }) => [styles.row, !item.read && styles.unread, pressed && { opacity: 0.8 }]}>
          {item.actor ? <Avatar name={item.actor.name} color={item.actor.color} uri={item.actor.avatarUrl} size={40} /> : null}
          <View style={{ flex: 1 }}>
            <Text>
              <Text variant="bodyStrong">{item.actor?.name ?? 'Someone'}</Text> {VERB[item.kind] ?? 'interacted with you'}
            </Text>
            <Text variant="caption" color={colors.textTertiary}>
              {timeAgo(item.createdAt)}
            </Text>
          </View>
          {!item.read ? <View style={styles.dot} /> : null}
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.sm, maxWidth: 680, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  unread: { backgroundColor: colors.surface },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
});
