import { useMemo } from 'react';

import { ME, type FeedAuthor } from '@/lib/feed';
import { useStore } from '@/store/useStore';

export function useMe(): FeedAuthor {
  const name = useStore((s) => s.profile.name);
  const handle = useStore((s) => s.profile.handle);
  return useMemo(() => ({ ...ME, name: name || 'You', handle: handle || 'you' }), [name, handle]);
}
