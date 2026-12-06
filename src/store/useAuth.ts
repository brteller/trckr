import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { api, setApiToken, setUnauthorizedHandler, unwrap } from '@/lib/api';
import { loadToken, saveToken } from '@/lib/secureToken';
import { useStore } from '@/store/useStore';

export type PublicUser = { id: string; name: string; handle: string; color: string; avatarUrl: string | null; bio: string | null };

export type Me = PublicUser & {
  email: string | null;
  isPro: boolean;
  proExpiresAt: string | null;
  isAdmin: boolean;
  hasPassword: boolean;
  providers: ('apple' | 'google')[];
  followers: number;
  following: number;
  createdAt: string;
};

type AuthResponse = { token: string; user: Me };

type AuthState = {
  ready: boolean;
  token: string | null;
  user: Me | null;
};

type AuthActions = {
  init: () => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<Me>;
  login: (email: string, password: string) => Promise<Me>;
  apple: (identityToken: string, name?: string) => Promise<Me>;
  google: (idToken: string) => Promise<Me>;
  forgot: (email: string) => Promise<string>;
  refresh: () => Promise<Me | null>;
  update: (patch: Partial<Pick<Me, 'name' | 'handle' | 'bio'>>) => Promise<Me>;
  logout: () => Promise<void>;
  deleteAccount: (password?: string) => Promise<void>;
  /** Called after any sign-in. Set by the sync engine. */
  onSignedIn?: (me: Me) => void;
  onSignedOut?: () => void;
};

const device = `${Platform.OS}`;

export const useAuth = create<AuthState & AuthActions>()(
  persist(
    (set, get) => {
      const accept = async ({ token, user }: AuthResponse) => {
        await saveToken(token);
        setApiToken(token);
        set({ token, user });
        if (user.isPro) useStore.getState().setPro(true);
        get().onSignedIn?.(user);
        return user;
      };
      const clear = async () => {
        await saveToken(null);
        setApiToken(null);
        set({ token: null, user: null });
        get().onSignedOut?.();
      };

      return {
        ready: false,
        token: null,
        user: null,

        init: async () => {
          const t = await loadToken().catch(() => null);
          setApiToken(t);
          setUnauthorizedHandler(() => {
            clear();
          });
          set({ token: t, ready: true, user: t ? get().user : null });
          if (t) get().refresh().catch(() => {});
        },

        register: async (name, email, password) => accept(await api<AuthResponse>('/auth/register', { body: { name, email, password, device } })),
        login: async (email, password) => accept(await api<AuthResponse>('/auth/login', { body: { email, password, device } })),
        apple: async (identityToken, name) => accept(await api<AuthResponse>('/auth/apple', { body: { identityToken, name, device } })),
        google: async (idToken) => accept(await api<AuthResponse>('/auth/google', { body: { idToken, device } })),
        forgot: async (email) => (await api<{ message: string }>('/auth/forgot', { body: { email } })).message,

        refresh: async () => {
          if (!get().token) return null;
          const user = unwrap(await api<{ data: Me }>('/me'));
          set({ user });
          // Server-side entitlement (web purchases, or another device) unlocks Pro here too.
          if (user.isPro) useStore.getState().setPro(true);
          return user;
        },

        update: async (patch) => {
          const user = unwrap(await api<{ data: Me }>('/me', { method: 'PATCH', body: patch }));
          set({ user });
          return user;
        },

        logout: async () => {
          await api('/auth/logout', { method: 'POST' }).catch(() => {});
          await clear();
        },

        deleteAccount: async (password) => {
          await api('/me', { method: 'DELETE', body: password ? { password } : {} });
          await clear();
        },
      };
    },
    {
      name: 'trckr-auth-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ user: s.user }),
    },
  ),
);

export const useSignedIn = () => useAuth((s) => Boolean(s.token));
