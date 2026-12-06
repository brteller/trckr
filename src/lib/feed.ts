import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { SEED_POSTS } from '@/data/seedFeed';
import { supabase } from '@/lib/supabase';
import { uid } from '@/lib/util';

export type FeedAuthor = { id: string; name: string; handle: string; color: string };

export type FeedPost = {
  id: string;
  author: FeedAuthor;
  createdAt: string;
  caption: string;
  photoUri?: string;
  weightChangeKg?: number;
  weeks?: number;
  streak?: number;
  compounds?: string[];
  milestone?: string;
  likes: number;
  comments: number;
  likedByMe: boolean;
};

export type FeedComment = { id: string; postId: string; author: FeedAuthor; body: string; createdAt: string };

export type NewPost = Omit<FeedPost, 'id' | 'author' | 'createdAt' | 'likes' | 'comments' | 'likedByMe'>;

export const ME: FeedAuthor = { id: 'me', name: 'You', handle: 'you', color: '#6EF2C0' };

/* ------------------------------------------------------------------ */
/* Local feed (used until Supabase env vars are set)                   */
/* ------------------------------------------------------------------ */

type LocalFeed = {
  posts: FeedPost[];
  comments: FeedComment[];
  following: string[];
  blocked: string[];
  reported: string[];
};

const useLocalFeed = create<LocalFeed>()(
  persist((): LocalFeed => ({ posts: SEED_POSTS, comments: [], following: ['u_maya', 'u_jordan'], blocked: [], reported: [] }), {
    name: 'trckr-feed-v1',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

export const feedIsLive = Boolean(supabase);

export type FeedTab = 'trending' | 'following' | 'mine';

export async function listPosts(tab: FeedTab, me: FeedAuthor): Promise<FeedPost[]> {
  if (supabase) {
    await ensureSession(me);
    return listRemote(tab);
  }
  const s = useLocalFeed.getState();
  let posts = s.posts.filter((p) => !s.blocked.includes(p.author.id) && !s.reported.includes(p.id));
  if (tab === 'following') posts = posts.filter((p) => s.following.includes(p.author.id) || p.author.id === me.id);
  if (tab === 'mine') posts = posts.filter((p) => p.author.id === me.id);
  if (tab === 'trending') posts = [...posts].sort((a, b) => score(b) - score(a));
  else posts = [...posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return posts.map((p) => (p.author.id === 'me' ? { ...p, author: me } : p));
}

const score = (p: FeedPost) => (p.likes + p.comments * 2) / Math.pow((Date.now() - new Date(p.createdAt).getTime()) / 3_600_000 + 2, 1.2);

export async function createPost(post: NewPost, me: FeedAuthor): Promise<void> {
  if (supabase) {
    await ensureSession(me);
    return createRemote(post);
  }
  const p: FeedPost = { ...post, id: uid(), author: { ...me, id: 'me' }, createdAt: new Date().toISOString(), likes: 0, comments: 0, likedByMe: false };
  useLocalFeed.setState((s) => ({ posts: [p, ...s.posts] }));
}

export async function toggleLike(postId: string): Promise<void> {
  if (supabase) return toggleLikeRemote(postId);
  useLocalFeed.setState((s) => ({
    posts: s.posts.map((p) => (p.id === postId ? { ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) } : p)),
  }));
}

export async function listComments(postId: string, me: FeedAuthor): Promise<FeedComment[]> {
  if (supabase) return listCommentsRemote(postId);
  return useLocalFeed
    .getState()
    .comments.filter((c) => c.postId === postId)
    .map((c) => (c.author.id === 'me' ? { ...c, author: me } : c));
}

export async function addComment(postId: string, body: string, me: FeedAuthor): Promise<void> {
  if (supabase) {
    await ensureSession(me);
    return addCommentRemote(postId, body);
  }
  const c: FeedComment = { id: uid(), postId, author: { ...me, id: 'me' }, body, createdAt: new Date().toISOString() };
  useLocalFeed.setState((s) => ({ comments: [...s.comments, c], posts: s.posts.map((p) => (p.id === postId ? { ...p, comments: p.comments + 1 } : p)) }));
}

export async function deletePost(postId: string): Promise<void> {
  if (supabase) {
    await supabase.from('posts').delete().eq('id', postId);
    return;
  }
  useLocalFeed.setState((s) => ({ posts: s.posts.filter((p) => p.id !== postId) }));
}

export async function reportPost(postId: string, reason: string): Promise<void> {
  if (supabase) {
    await supabase.from('reports').insert({ post_id: postId, reason });
    return;
  }
  useLocalFeed.setState((s) => ({ reported: [...s.reported, postId] }));
}

export async function blockUser(userId: string): Promise<void> {
  if (supabase) {
    await supabase.from('blocks').insert({ blocked_id: userId });
    return;
  }
  useLocalFeed.setState((s) => ({ blocked: [...s.blocked, userId] }));
}

export async function toggleFollow(userId: string): Promise<boolean> {
  if (supabase) {
    const { data } = await supabase.from('follows').select('followee_id').eq('followee_id', userId).maybeSingle();
    if (data) await supabase.from('follows').delete().eq('followee_id', userId);
    else await supabase.from('follows').insert({ followee_id: userId });
    return !data;
  }
  const s = useLocalFeed.getState();
  const following = s.following.includes(userId);
  useLocalFeed.setState({ following: following ? s.following.filter((x) => x !== userId) : [...s.following, userId] });
  return !following;
}

export function useIsFollowing(userId: string) {
  return useLocalFeed((s) => s.following.includes(userId));
}

/* ------------------------------------------------------------------ */
/* Supabase feed. Tables + RLS in supabase/schema.sql                   */
/* ------------------------------------------------------------------ */

type Row = {
  id: string;
  created_at: string;
  caption: string;
  photo_url: string | null;
  weight_change_kg: number | null;
  weeks: number | null;
  streak: number | null;
  compounds: string[] | null;
  milestone: string | null;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  author_id: string;
  author_name: string;
  author_handle: string;
  author_color: string;
};

const mapRow = (r: Row): FeedPost => ({
  id: r.id,
  createdAt: r.created_at,
  caption: r.caption,
  photoUri: r.photo_url ?? undefined,
  weightChangeKg: r.weight_change_kg ?? undefined,
  weeks: r.weeks ?? undefined,
  streak: r.streak ?? undefined,
  compounds: r.compounds ?? undefined,
  milestone: r.milestone ?? undefined,
  likes: r.like_count,
  comments: r.comment_count,
  likedByMe: r.liked_by_me,
  author: { id: r.author_id, name: r.author_name, handle: r.author_handle, color: r.author_color },
});

/**
 * MVP auth: anonymous Supabase session tied to this install, plus a profile row from onboarding.
 * Swap for Sign in with Apple / Google before relying on cross-device sync.
 */
let sessionReady: Promise<void> | null = null;
export function ensureSession(me: FeedAuthor): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (!sessionReady) {
    sessionReady = (async () => {
      const { data } = await supabase!.auth.getSession();
      let userId = data.session?.user.id;
      if (!userId) {
        const res = await supabase!.auth.signInAnonymously();
        if (res.error) throw res.error;
        userId = res.data.user?.id;
      }
      if (!userId) throw new Error('No session');
      const handle = `${me.handle || 'trckr'}${userId.slice(0, 4)}`;
      await supabase!.from('profiles').upsert({ id: userId, name: me.name, handle, color: me.color }, { onConflict: 'id', ignoreDuplicates: true });
    })().catch((e) => {
      sessionReady = null;
      throw e;
    });
  }
  return sessionReady;
}

async function listRemote(tab: FeedTab): Promise<FeedPost[]> {
  const { data, error } = await supabase!.rpc('feed', { tab, page_size: 50 });
  if (error) throw error;
  return (data as Row[]).map(mapRow);
}

async function uploadPhoto(uri: string): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.arrayBuffer();
  const path = `${uid()}.jpg`;
  const { error } = await supabase!.storage.from('post-photos').upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  return supabase!.storage.from('post-photos').getPublicUrl(path).data.publicUrl;
}

async function createRemote(post: NewPost): Promise<void> {
  const photo_url = post.photoUri ? await uploadPhoto(post.photoUri) : null;
  const { error } = await supabase!.from('posts').insert({
    caption: post.caption,
    photo_url,
    weight_change_kg: post.weightChangeKg ?? null,
    weeks: post.weeks ?? null,
    streak: post.streak ?? null,
    compounds: post.compounds ?? null,
    milestone: post.milestone ?? null,
  });
  if (error) throw error;
}

async function toggleLikeRemote(postId: string): Promise<void> {
  const { error } = await supabase!.rpc('toggle_like', { p_post_id: postId });
  if (error) throw error;
}

async function listCommentsRemote(postId: string): Promise<FeedComment[]> {
  const { data, error } = await supabase!
    .from('comments_view')
    .select('*')
    .eq('post_id', postId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r: { id: string; post_id: string; body: string; created_at: string; author_id: string; author_name: string; author_handle: string; author_color: string }) => ({
    id: r.id,
    postId: r.post_id,
    body: r.body,
    createdAt: r.created_at,
    author: { id: r.author_id, name: r.author_name, handle: r.author_handle, color: r.author_color },
  }));
}

async function addCommentRemote(postId: string, body: string): Promise<void> {
  const { error } = await supabase!.from('comments').insert({ post_id: postId, body });
  if (error) throw error;
}
