import { Platform } from 'react-native';

/**
 * Trckr API client (Laravel, /api/v1).
 * Local dev: `php artisan serve` → http://localhost:8000. On a phone, set EXPO_PUBLIC_API_URL to your Mac's LAN IP.
 */
const fallback = Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';
export const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || fallback).replace(/\/+$/, '');
export const API_URL = `${API_ORIGIN}/api/v1`;

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setApiToken = (t: string | null) => {
  token = t;
};
export const getApiToken = () => token;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

export class ApiError extends Error {
  status: number;
  fields: Record<string, string[]>;
  constructor(status: number, message: string, fields: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
  /** First validation message for a field, if any. */
  field(name: string) {
    return this.fields[name]?.[0];
  }
}

export const isOffline = (e: unknown) => e instanceof ApiError && e.status === 0;

type Options = { method?: string; body?: unknown; form?: FormData; query?: Record<string, string | number | undefined>; timeoutMs?: number };

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const qs = opts.query
    ? '?' +
      Object.entries(opts.query)
        .filter(([, v]) => v !== undefined && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 20_000);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}${qs}`, {
      method: opts.method ?? (opts.body !== undefined || opts.form ? 'POST' : 'GET'),
      headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
      signal: ctrl.signal,
    });
  } catch {
    throw new ApiError(0, 'You’re offline. We’ll sync when you’re back.');
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    // non-JSON (HTML error page)
  }
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    const message =
      (json.message as string) ||
      (res.status === 429 ? 'Slow down a little and try again.' : res.status >= 500 ? 'Something went wrong on our side. Try again.' : 'Request failed.');
    throw new ApiError(res.status, message, (json.errors as Record<string, string[]>) ?? {});
  }
  return json as T;
}

/** Single Laravel resources come back as { data: … }; collections keep { data: [...] }. */
export const unwrap = <T>(r: { data: T } | T): T => (r && typeof r === 'object' && 'data' in (r as object) ? (r as { data: T }).data : (r as T));

/** Appends a local image (file://, blob:, data:) to a FormData in a way that works on native and web. */
export async function appendImage(form: FormData, field: string, uri: string) {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    form.append(field, blob, 'photo.jpg');
  } else {
    form.append(field, { uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  }
}
