import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/components/Dialog';
import { Avatar, PostCard } from '@/components/PostCard';
import { EmptyState, IconButton, Row, Text } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { addComment, deleteComment, getPost, listComments, toggleLike, type FeedComment, type FeedPost } from '@/lib/feed';
import { moderateText } from '@/lib/moderation';
import { useMe } from '@/lib/useMe';
import { useRequireAccount } from '@/lib/useRequireAccount';
import { timeAgo } from '@/lib/util';
import { useStore } from '@/store/useStore';
import { colors, radius, space, type } from '@/theme/tokens';

export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const me = useMe();
  const requireAccount = useRequireAccount();
  const unit = useStore((s) => s.profile.weightUnit);
  const [post, setPost] = useState<FeedPost | undefined>();
  const [missing, setMissing] = useState(false);
  const [comments, setComments] = useState<FeedComment[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, cs] = await Promise.all([getPost(id), listComments(id)]);
      setPost(p);
      setMissing(!p);
      setComments(cs);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setMissing(true);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    if (!requireAccount()) return;
    const check = moderateText(body);
    if (!check.ok) {
      showAlert('Can’t post this', check.reason);
      return;
    }
    setSending(true);
    try {
      const c = await addComment(id, body);
      setText('');
      setComments((cs) => [...cs, c]);
      setPost((p) => (p ? { ...p, comments: p.comments + 1 } : p));
    } catch (e) {
      showAlert('Couldn’t comment', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setSending(false);
    }
  };

  const commentOptions = (c: FeedComment) => {
    if (c.author.id !== me.id) return;
    showAlert('Your comment', undefined, [
      {
        text: 'Delete comment',
        style: 'destructive',
        onPress: () =>
          deleteComment(c.id)
            .then(() => {
              setComments((cs) => cs.filter((x) => x.id !== c.id));
              setPost((p) => (p ? { ...p, comments: Math.max(0, p.comments - 1) } : p));
            })
            .catch(() => showAlert('Couldn’t delete that comment')),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  if (missing) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: space.xl }}>
        <EmptyState icon="eye-off" title="Post unavailable" body="This post was removed or isn’t visible to you." action="Back to feed" onAction={() => router.back()} />
      </View>
    );
  }
  if (!post) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
        <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
          <PostCard
            post={post}
            unit={unit}
            isMine={post.author.id === me.id}
            onLike={async () => {
              if (!requireAccount()) return;
              setPost({ ...post, likedByMe: !post.likedByMe, likes: post.likes + (post.likedByMe ? -1 : 1) });
              const r = await toggleLike(post.id).catch(() => null);
              if (r) setPost((p) => (p ? { ...p, likedByMe: r.liked, likes: r.likes } : p));
            }}
            onAuthor={() => requireAccount() && router.push({ pathname: '/user/[id]', params: { id: post.author.id } })}
            onChanged={() => router.back()}
          />
          <Text variant="heading">Comments</Text>
          {comments.length === 0 ? (
            <Text color={colors.textSecondary}>Be the first to cheer them on.</Text>
          ) : (
            comments.map((c) => (
              <Pressable key={c.id} onLongPress={() => commentOptions(c)} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
                <Avatar name={c.author.name} color={c.author.color} size={32} uri={c.author.avatarUrl} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="caption" color={colors.textSecondary}>
                    {c.author.name} · {timeAgo(c.createdAt)}
                  </Text>
                  <Text>{c.body}</Text>
                </View>
                {c.author.id === me.id ? (
                  <Pressable onPress={() => commentOptions(c)} hitSlop={8} accessibilityLabel="Comment options">
                    <Ionicons name="ellipsis-horizontal" size={16} color={colors.textTertiary} />
                  </Pressable>
                ) : null}
              </Pressable>
            ))
          )}
        </ScrollView>
        <Row style={styles.composer}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={send} placeholder={me.id === 'me' ? 'Sign up to comment' : 'Add a comment'} onFocus={() => requireAccount()} placeholderTextColor={colors.textTertiary} style={styles.input} maxLength={300} />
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
