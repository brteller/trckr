import { AppState, Platform } from 'react-native';
import { create } from 'zustand';

import { api, API_URL, appendImage, ApiError, getApiToken, isOffline } from '@/lib/api';
import type { QueuedChange } from '@/store/useStore';
import { useStore } from '@/store/useStore';
import { useAuth } from '@/store/useAuth';

/**
 * Offline-first cloud sync.
 * Every local change is queued (by watching the store), pushed to /sync, and the server returns
 * everything changed since our cursor. Conflicts resolve last-write-wins on updatedAt.
 */

type StoreState = ReturnType<typeof useStore.getState>;
type CollectionKey = 'protocols' | 'logs' | 'supplies' | 'weights' | 'waists' | 'photos' | 'checkIns';

const COLLECTIONS: Record<CollectionKey, string> = {
  protocols: 'protocol',
  logs: 'dose',
  supplies: 'supply',
  weights: 'weight',
  waists: 'measurement',
  photos: 'photo',
  checkIns: 'checkin',
};
const TYPE_TO_KEY = Object.fromEntries(Object.entries(COLLECTIONS).map(([k, v]) => [v, k])) as Record<string, CollectionKey>;

type SyncStatus = { status: 'idle' | 'syncing' | 'offline' | 'error'; lastSyncedAt: string | null; error: string | null };
export const useSyncStatus = create<SyncStatus>(() => ({ status: 'idle', lastSyncedAt: null, error: null }));

let applyingRemote = false;
let started = false;
let running: Promise<void> | null = null;
let again = false;
let debounce: ReturnType<typeof setTimeout> | null = null;

const signedIn = () => Boolean(getApiToken());

function settingsData(s: StoreState) {
  return { profile: s.profile, onboarded: s.onboarded };
}

/* ------------------------------------------------------------------ */
/* Change tracking                                                      */
/* ------------------------------------------------------------------ */

function diff(prev: StoreState, next: StoreState) {
  const queue: Record<string, QueuedChange> = {};
  const now = new Date().toISOString();
  for (const key of Object.keys(COLLECTIONS) as CollectionKey[]) {
    const a = prev[key] as { id: string }[];
    const b = next[key] as { id: string }[];
    if (a === b) continue;
    const before = new Map(a.map((x) => [x.id, x]));
    for (const item of b) {
      if (before.get(item.id) !== item) queue[item.id] = { type: COLLECTIONS[key], updatedAt: now };
      before.delete(item.id);
    }
    for (const id of before.keys()) queue[id] = { type: COLLECTIONS[key], updatedAt: now, deleted: true };
  }
  if (prev.profile !== next.profile || prev.onboarded !== next.onboarded) {
    queue[next.settingsId] = { type: 'settings', updatedAt: now };
  }
  return queue;
}

/** Queues every local record (first sign-in on this device merges local data up). */
export function queueEverything() {
  const s = useStore.getState();
  const now = new Date().toISOString();
  const queue: Record<string, QueuedChange> = { ...s.syncQueue };
  for (const key of Object.keys(COLLECTIONS) as CollectionKey[]) {
    for (const item of s[key] as { id: string }[]) queue[item.id] ??= { type: COLLECTIONS[key], updatedAt: now };
  }
  if (s.onboarded) queue[s.settingsId] ??= { type: 'settings', updatedAt: now };
  useStore.setState({ syncQueue: queue });
}

/* ------------------------------------------------------------------ */
/* Push / pull                                                          */
/* ------------------------------------------------------------------ */

function findItem(s: StoreState, id: string, type: string): unknown {
  if (type === 'settings') return settingsData(s);
  const key = TYPE_TO_KEY[type];
  return key ? (s[key] as { id: string }[]).find((x) => x.id === id) : undefined;
}

async function uploadPendingPhotos() {
  const s = useStore.getState();
  const pending = s.photos.filter((p) => !p.remotePath && s.syncQueue[p.id] && !s.syncQueue[p.id].deleted);
  for (const p of pending) {
    const form = new FormData();
    await appendImage(form, 'photo', p.uri);
    const { path } = await api<{ path: string }>('/media/private', { form, timeoutMs: 60_000 });
    applyingRemote = true;
    useStore.setState((st) => ({ photos: st.photos.map((x) => (x.id === p.id ? { ...x, remotePath: path } : x)) }));
    applyingRemote = false;
  }
}

type RemoteRecord = { id: string; type: string; data: Record<string, unknown> | null; updatedAt: string; deleted: boolean };

function applyRemote(records: RemoteRecord[]) {
  if (!records.length) return;
  applyingRemote = true;
  try {
    useStore.setState((s) => {
      const patch: Partial<StoreState> = {};
      const lists: Partial<Record<CollectionKey, { id: string }[]>> = {};
      for (const r of records) {
        // A newer local edit wins until it is pushed.
        const local = s.syncQueue[r.id];
        if (local && local.updatedAt > r.updatedAt) continue;
        if (r.type === 'settings') {
          if (r.deleted || !r.data) continue;
          const d = r.data as ReturnType<typeof settingsData>;
          patch.profile = { ...s.profile, ...d.profile };
          patch.onboarded = s.onboarded || Boolean(d.onboarded);
          patch.settingsId = r.id;
          continue;
        }
        const key = TYPE_TO_KEY[r.type];
        if (!key) continue;
        const list = (lists[key] ??= [...(s[key] as { id: string }[])]);
        const i = list.findIndex((x) => x.id === r.id);
        if (r.deleted) {
          if (i >= 0) list.splice(i, 1);
        } else if (r.data) {
          const prev = i >= 0 ? (list[i] as Record<string, unknown>) : {};
          // Keep this device's local photo file if we have one.
          const item = { ...r.data, id: r.id, ...(key === 'photos' ? { uri: (prev.uri as string) ?? '' } : {}) } as { id: string };
          if (i >= 0) list[i] = item;
          else list.push(item);
        }
      }
      for (const [key, list] of Object.entries(lists) as [CollectionKey, { id: string; date?: string; takenAt?: string }[]][]) {
        if (key === 'logs') list.sort((a, b) => (b.takenAt ?? '').localeCompare(a.takenAt ?? ''));
        else if (key === 'weights' || key === 'waists' || key === 'photos') list.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
        else if (key === 'checkIns') list.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
        (patch as Record<string, unknown>)[key] = list;
      }
      return patch;
    });
  } finally {
    applyingRemote = false;
  }
}

async function runOnce() {
  await uploadPendingPhotos();
  const s = useStore.getState();
  const queued = Object.entries(s.syncQueue);
  const changes = queued.map(([id, q]) => ({
    id,
    type: q.type,
    updatedAt: q.updatedAt,
    deleted: Boolean(q.deleted),
    data: q.deleted ? null : (findItem(s, id, q.type) ?? null),
  }));
  const res = await api<{ cursor: string; records: RemoteRecord[] }>('/sync', {
    body: { since: s.syncCursor, changes },
    timeoutMs: 45_000,
  });
  // Drop only what we sent; anything edited mid-flight stays queued.
  useStore.setState((st) => {
    const q = { ...st.syncQueue };
    for (const [id, sent] of queued) if (q[id]?.updatedAt === sent.updatedAt) delete q[id];
    return { syncQueue: q, syncCursor: res.cursor };
  });
  applyRemote(res.records);
}

/** Runs a sync now (coalesces concurrent calls). Safe to call any time. */
export function syncNow(): Promise<void> {
  if (!signedIn()) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  useSyncStatus.setState({ status: 'syncing', error: null });
  running = (async () => {
    try {
      do {
        again = false;
        await runOnce();
      } while (again);
      useSyncStatus.setState({ status: 'idle', lastSyncedAt: new Date().toISOString(), error: null });
    } catch (e) {
      useSyncStatus.setState({ status: isOffline(e) ? 'offline' : 'error', error: e instanceof ApiError ? e.message : 'Sync failed' });
    } finally {
      running = null;
    }
  })();
  return running;
}

function schedule(ms = 1500) {
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(() => syncNow(), ms);
}

/** Wire up once at app start, after the store has hydrated. */
export function startSync() {
  if (started) return;
  started = true;

  useStore.subscribe((next, prev) => {
    if (applyingRemote || !prev.hydrated) return;
    const q = diff(prev, next);
    if (!Object.keys(q).length) return;
    useStore.setState((s) => ({ syncQueue: { ...s.syncQueue, ...q } }));
    if (signedIn()) schedule();
  });

  AppState.addEventListener('change', (st) => {
    if (st === 'active') syncNow();
  });
  if (Platform.OS === 'web') globalThis.addEventListener?.('online', () => syncNow());
  setInterval(() => syncNow(), 5 * 60_000);

  useAuth.setState({
    onSignedIn: () => {
      queueEverything();
      useStore.setState({ syncCursor: null });
      syncNow();
    },
  });

  syncNow();
}

/** Sign-out: push what's left, then clear health data from this device. */
export async function signOutAndClear() {
  await syncNow().catch(() => {});
  await useAuth.getState().logout();
  useStore.getState().resetAll();
}

/** Image source for a progress photo that may live on another device. */
export function photoSource(p: { uri: string; remotePath?: string }) {
  const usableLocal = Boolean(p.uri) && !(Platform.OS === 'web' && p.remotePath);
  if (usableLocal || !p.remotePath) return { uri: p.uri };
  const t = getApiToken();
  return { uri: `${API_URL}/media/private/${p.remotePath}`, headers: t ? { Authorization: `Bearer ${t}` } : undefined };
}
