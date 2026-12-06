import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { Avatar } from '@/components/PostCard';
import { Button, EmptyState, Row, Text } from '@/components/ui';
import { listBlocked, unblockUser, type FeedAuthor } from '@/lib/feed';
import { colors, space } from '@/theme/tokens';

export default function Blocked() {
  const [users, setUsers] = useState<FeedAuthor[] | null>(null);
  const load = useCallback(async () => setUsers(await listBlocked().catch(() => [])), []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.list}
      data={users ?? []}
      keyExtractor={(u) => u.id}
      ListEmptyComponent={users ? <EmptyState icon="shield-checkmark" title="No blocked accounts" body="People you block can’t see your posts, and you won’t see theirs." /> : undefined}
      renderItem={({ item }) => (
        <Row>
          <Avatar name={item.name} color={item.color} uri={item.avatarUrl} />
          <Text variant="bodyStrong" style={{ flex: 1 }}>
            @{item.handle}
          </Text>
          <Button
            title="Unblock"
            variant="secondary"
            small
            onPress={async () => {
              await unblockUser(item.id).catch(() => {});
              setUsers((u) => (u ?? []).filter((x) => x.id !== item.id));
            }}
          />
        </Row>
      )}
    />
  );
}

const styles = StyleSheet.create({ list: { padding: space.xl, gap: space.lg, maxWidth: 680, width: '100%', alignSelf: 'center' } });
