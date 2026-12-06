import { useMemo } from 'react';

import type { FeedAuthor } from '@/lib/feed';
import { useAuth } from '@/store/useAuth';
import { useStore } from '@/store/useStore';

/** The signed-in account as a feed author, falling back to the local profile. */
export function useMe(): FeedAuthor {
  const user = useAuth((s) => s.user);
  const name = useStore((s) => s.profile.name);
  const handle = useStore((s) => s.profile.handle);
  return useMemo(
    () => (user ? { id: user.id, name: user.name, handle: user.handle, color: user.color, avatarUrl: user.avatarUrl } : { id: 'me', name: name || 'You', handle: handle || 'you', color: '#6EF2C0' }),
    [user, name, handle],
  );
}
