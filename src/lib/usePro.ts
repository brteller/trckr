import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useStore } from '@/store/useStore';

export const FREE_PROTOCOL_LIMIT = 1;

/** Returns a guard: call it before a Pro action; it opens the paywall and returns false when locked. */
export function useProGate() {
  const isPro = useStore((s) => s.isPro);
  const router = useRouter();
  return useCallback(
    (source: string) => {
      if (isPro) return true;
      router.push({ pathname: '/paywall', params: { source } });
      return false;
    },
    [isPro, router],
  );
}
