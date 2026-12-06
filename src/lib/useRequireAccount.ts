import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useAuth } from '@/store/useAuth';

/** Returns a guard for community actions: opens sign-up and returns false when signed out. */
export function useRequireAccount() {
  const router = useRouter();
  const signedIn = useAuth((s) => Boolean(s.token));
  return useCallback(() => {
    if (signedIn) return true;
    router.push({ pathname: '/auth', params: { reason: 'community' } });
    return false;
  }, [signedIn, router]);
}
