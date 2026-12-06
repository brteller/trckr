import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'trckr.token';

export async function loadToken(): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
}

export async function saveToken(t: string | null) {
  if (Platform.OS === 'web') {
    if (t) globalThis.localStorage?.setItem(KEY, t);
    else globalThis.localStorage?.removeItem(KEY);
    return;
  }
  if (t) await SecureStore.setItemAsync(KEY, t);
  else await SecureStore.deleteItemAsync(KEY);
}
