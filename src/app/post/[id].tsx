import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar, PostCard } from '@/components/PostCard';
import { IconButton, Row, Text } from '@/components/ui';
import { addComment, listComments, listPosts, toggleLike, type FeedComment, type FeedPost } from '@/lib/feed';
import { moderateText } from '@/lib/moderation';
import { useMe } from '@/lib/useMe';
import { useProGate } from '@/lib/usePro';
import { timeAgo } from '@/lib/util';
import { useStore } from '@/store/useStore';
import { colors, radius, space, type } from '@/theme/tokens';

export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const me = useMe();
  const gate = useProGate();
  const unit = useStore((s) => s.profile.weightUnit);
  const [post, setPost] = useState<FeedPost | undefined>();
  const [comments, setComments] = useState<FeedComment[]>([]);
  const [text, setText] = useState('');

  const load = useCallback(async () => {
    const all = await listPosts('trending', me);
    setPost(all.find((p) => p.id === id));
    setComments(await listComments(id, me));
  }, [id, me]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const all = await listPosts('trending', me);
      const cs = await listComments(id, me);
      if (!alive) return;
      setPost(all.find((p) => p.id === id));
      setComments(cs);
    })();
    return () => {
      alive = false;
    };
  }, [id, me]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    if (!gate('comment')) return;
    const check = moderateText(body);
    if (!check.ok) {
      Alert.alert('Can’t post this', check.reason);
      return;
    }
    setText('');
    await addComment(id, body, me);
    load();
  };

  if (!post) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
        <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
          <PostCard
            post={post}
            unit={unit}
            isMine={post.author.id === me.id}
            onLike={async () => {
              await toggleLike(post.id);
              load();
            }}
            onChanged={() => router.back()}
          />
          <Text variant="heading">Comments</Text>
          {comments.length === 0 ? (
            <Text color={colors.textSecondary}>Be the first to cheer them on.</Text>
          ) : (
            comments.map((c) => (
              <Row key={c.id} style={{ alignItems: 'flex-start' }}>
                <Avatar name={c.author.name} color={c.author.color} size={32} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="caption" color={colors.textSecondary}>
                    {c.author.name} · {timeAgo(c.createdAt)}
                  </Text>
                  <Text>{c.body}</Text>
                </View>
              </Row>
            ))
          )}
        </ScrollView>
        <Row style={styles.composer}>
          <TextInput value={text} onChangeText={setText} placeholder="Add a comment" placeholderTextColor={colors.textTertiary} style={styles.input} maxLength={300} />
          <IconButton icon="arrow-up-circle" size={32} color={text.trim() ? colors.accent : colors.textTertiary} onPress={send} />
        </Row>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  composer: { paddingHorizontal: space.lg, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  input: { ...type.body, flex: 1, color: colors.text, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: 10 },
});
