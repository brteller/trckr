import { SEED_POSTS } from '@/data/seedFeed';
import { api, appendImage, getApiToken, unwrap } from '@/lib/api';

/**
 * Community feed, served by the Trckr API. Signed-out visitors see a read-only sample feed
 * and are asked to create an account before they post, like, comment or follow.
 */

export type FeedAuthor = { id: string; name: string; handle: string; color: string; avatarUrl?: string | null; bio?: string | null };

export type FeedPost = {
  id: string;
  author: FeedAuthor;
  createdAt: string;
  caption: string;
  photoUri?: string | null;
  weightChangeKg?: number | null;
  weeks?: number | null;
  streak?: number | null;
  compounds?: string[] | null;
  milestone?: string | null;
  likes: number;
  comments: number;
  likedByMe: boolean;
};

export type FeedComment = { id: string; postId: string; author: FeedAuthor; body: string; createdAt: string };

export type NewPost = Omit<FeedPost, 'id' | 'author' | 'createdAt' | 'likes' | 'comments' | 'likedByMe'>;

export type FeedTab = 'trending' | 'following' | 'mine';

export type UserProfile = { user: FeedAuthor; followers: number; following: number; posts: number; isFollowing: boolean; isMe: boolean };

export type ActivityItem = {
  id: string;
  kind: 'like' | 'comment' | 'follow' | string;
  actor: FeedAuthor | null;
  postId: string | null;
  read: boolean;
  createdAt: string;
};

export const feedIsLive = () => Boolean(getApiToken());

export class SignInRequired extends Error {
  constructor() {
    super('Create a free account to join the community.');
  }
}
const requireAuth = () => {
  if (!getApiToken()) throw new SignInRequired();
};

export async function listPosts(tab: FeedTab, page = 1, userId?: string): Promise<{ posts: FeedPost[]; hasMore: boolean }> {
  if (!getApiToken()) return { posts: tab === 'trending' && page === 1 ? SEED_POSTS : [], hasMore: false };
  const res = await api<{ data: FeedPost[]; links?: { next: string | null } }>('/posts', {
    query: { tab: userId ? 'user' : tab, user: userId, page },
  });
  return { posts: res.data, hasMore: res.links ? Boolean(res.links.next) : res.data.length === 20 };
}

export async function getPost(id: string): Promise<FeedPost | undefined> {
  if (!getApiToken()) return SEED_POSTS.find((p) => p.id === id);
  return unwrap(await api<{ data: FeedPost }>(`/posts/${id}`));
}

export async function createPost(post: NewPost): Promise<FeedPost> {
  requireAuth();
  const form = new FormData();
  if (post.caption) form.append('caption', post.caption);
  if (post.weightChangeKg != null) form.append('weightChangeKg', String(post.weightChangeKg));
  if (post.weeks != null) form.append('weeks', String(post.weeks));
  if (post.streak != null) form.append('streak', String(post.streak));
  if (post.milestone) form.append('milestone', post.milestone);
  for (const c of post.compounds ?? []) form.append('compounds[]', c);
  if (post.photoUri) await appendImage(form, 'photo', post.photoUri);
  return unwrap(await api<{ data: FeedPost }>('/posts', { form, timeoutMs: 60_000 }));
}

export async function toggleLike(postId: string): Promise<{ liked: boolean; likes: number }> {
  requireAuth();
  return api(`/posts/${postId}/like`, { method: 'POST' });
}

export async function listComments(postId: string): Promise<FeedComment[]> {
  if (!getApiToken()) return [];
  return (await api<{ data: FeedComment[] }>(`/posts/${postId}/comments`)).data;
}

export async function addComment(postId: string, body: string): Promise<FeedComment> {
  requireAuth();
  return unwrap(await api<{ data: FeedComment }>(`/posts/${postId}/comments`, { body: { body } }));
}

export async function deleteComment(id: string): Promise<void> {
  await api(`/comments/${id}`, { method: 'DELETE' });
}

export async function deletePost(postId: string): Promise<void> {
  await api(`/posts/${postId}`, { method: 'DELETE' });
}

export async function reportPost(postId: string, reason: string): Promise<void> {
  requireAuth();
  await api(`/posts/${postId}/report`, { body: { reason } });
}

export async function blockUser(userId: string): Promise<void> {
  requireAuth();
  await api(`/users/${userId}/block`, { method: 'POST' });
}

export async function unblockUser(userId: string): Promise<void> {
  await api(`/users/${userId}/block`, { method: 'DELETE' });
}

export async function listBlocked(): Promise<FeedAuthor[]> {
  return (await api<{ data: FeedAuthor[] }>('/blocked')).data;
}

export async function toggleFollow(userId: string): Promise<boolean> {
  requireAuth();
  return (await api<{ following: boolean }>(`/users/${userId}/follow`, { method: 'POST' })).following;
}

export async function getProfile(userId: string): Promise<UserProfile> {
  requireAuth();
  return api<UserProfile>(`/users/${userId}`);
}

export async function searchUsers(q: string): Promise<FeedAuthor[]> {
  if (!getApiToken() || q.trim().length < 2) return [];
  return (await api<{ data: FeedAuthor[] }>('/users/search', { query: { q } })).data;
}

export async function listActivity(): Promise<ActivityItem[]> {
  if (!getApiToken()) return [];
  return (await api<{ items: ActivityItem[] }>('/activity')).items;
}

export async function unreadActivity(): Promise<number> {
  if (!getApiToken()) return 0;
  return (await api<{ unread: number }>('/activity/unread')).unread;
}
