import { randomUUID } from 'expo-crypto';

import type { WeightUnit } from '@/store/types';

/** UUID v4: ids double as server record ids for cloud sync. */
export const uid = () => randomUUID();
export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export const DAY_MS = 86_400_000;

export function toDateKey(d: Date | string = new Date()): string {
  const x = typeof d === 'string' ? new Date(d) : d;
  const y = x.getFullYear();
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const day = String(x.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function startOfDay(d: Date = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}

export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDate(d: Date | string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  return new Date(d).toLocaleDateString(undefined, opts);
}

export function relativeDay(d: Date | string): string {
  const diff = daysBetween(new Date(), new Date(d));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return formatDate(d, { weekday: 'long' });
  return formatDate(d);
}

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return formatDate(iso);
}

export const KG_PER_LB = 0.45359237;
export const toDisplayWeight = (kg: number, unit: WeightUnit) => (unit === 'lb' ? kg / KG_PER_LB : kg);
export const fromDisplayWeight = (v: number, unit: WeightUnit) => (unit === 'lb' ? v * KG_PER_LB : v);
export const fmtWeight = (kg: number, unit: WeightUnit, digits = 1) => `${toDisplayWeight(kg, unit).toFixed(digits)} ${unit}`;

export function fmtNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3)));
}

export const PROTOCOL_COLORS = ['#6EF2C0', '#9C8CFF', '#4CC9F0', '#FFC65C', '#FF8FB1', '#B6F36E'];

export const INJECTION_SITES = ['L abdomen', 'R abdomen', 'L thigh', 'R thigh', 'L arm', 'R arm', 'L glute', 'R glute'];

export const SIDE_EFFECTS = ['Nausea', 'Fatigue', 'Headache', 'Constipation', 'Reflux', 'Low appetite', 'Injection site', 'Poor sleep'];
