import { getCompound } from '@/data/library';
import type { DoseLog, Protocol } from '@/store/types';
import { DAY_MS, daysBetween, fromDateKey, startOfDay, toDateKey } from '@/lib/util';

/** Is a dose scheduled for this protocol on the given calendar day? */
export function isDueOn(p: Protocol, day: Date): boolean {
  if (!p.active) return false;
  const start = fromDateKey(p.startDate);
  const diff = daysBetween(start, day);
  if (diff < 0) return false;
  switch (p.schedule.kind) {
    case 'daily':
      return true;
    case 'interval':
      return diff % Math.max(1, p.schedule.intervalDays ?? 1) === 0;
    case 'weekdays':
      return (p.schedule.weekdays ?? []).includes(day.getDay());
  }
}

export function scheduledAt(p: Protocol, day: Date): Date {
  const [h, m] = p.time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

export function logsOnDay(logs: DoseLog[], protocolId: string, day: Date): DoseLog[] {
  const key = toDateKey(day);
  return logs.filter((l) => l.protocolId === protocolId && toDateKey(l.takenAt) === key);
}

export type TodayItem = { protocol: Protocol; at: Date; taken: DoseLog | undefined };

export function todayItems(protocols: Protocol[], logs: DoseLog[], day = new Date()): TodayItem[] {
  return protocols
    .filter((p) => isDueOn(p, day))
    .map((p) => ({ protocol: p, at: scheduledAt(p, day), taken: logsOnDay(logs, p.id, day)[0] }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

export function nextDose(p: Protocol, logs: DoseLog[], from = new Date()): Date | null {
  for (let i = 0; i < 60; i++) {
    const day = new Date(startOfDay(from).getTime() + i * DAY_MS);
    if (!isDueOn(p, day)) continue;
    if (i === 0 && logsOnDay(logs, p.id, day).length) continue;
    return scheduledAt(p, day);
  }
  return null;
}

export function scheduleLabel(p: Protocol): string {
  const s = p.schedule;
  if (s.kind === 'daily') return 'Every day';
  if (s.kind === 'interval') {
    const n = s.intervalDays ?? 1;
    if (n === 1) return 'Every day';
    if (n === 2) return 'Every other day';
    if (n === 7) return 'Once a week';
    if (n === 14) return 'Every 2 weeks';
    return `Every ${n} days`;
  }
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const days = (s.weekdays ?? []).slice().sort();
  if (days.length === 7) return 'Every day';
  return days.map((d) => names[d]).join(', ') || 'No days set';
}

/** Consecutive scheduled days (ending today or yesterday) with every due dose logged. */
export function adherenceStreak(protocols: Protocol[], logs: DoseLog[]): number {
  let streak = 0;
  const today = startOfDay();
  for (let i = 0; i < 365; i++) {
    const day = new Date(today.getTime() - i * DAY_MS);
    const due = protocols.filter((p) => isDueOn(p, day));
    if (!due.length) {
      if (i > 0) continue;
      continue;
    }
    const allTaken = due.every((p) => logsOnDay(logs, p.id, day).length > 0);
    if (allTaken) streak++;
    else if (i === 0) continue; // today still in progress
    else break;
  }
  return streak;
}

/** Share of scheduled doses taken over the last N days (excludes today). */
export function adherenceRate(protocols: Protocol[], logs: DoseLog[], days = 30): number | null {
  let due = 0;
  let taken = 0;
  const today = startOfDay();
  for (let i = 1; i <= days; i++) {
    const day = new Date(today.getTime() - i * DAY_MS);
    for (const p of protocols) {
      if (!isDueOn(p, day)) continue;
      due++;
      if (logsOnDay(logs, p.id, day).length) taken++;
    }
  }
  return due ? taken / due : null;
}

/**
 * Estimated relative active level using first-order elimination: sum(dose * 0.5^(t/halfLife)).
 * Educational visualisation only. Returns points every `stepHours` across the window.
 */
export function activeLevelSeries(p: Protocol, logs: DoseLog[], days = 28, stepHours = 6): { t: number; v: number }[] {
  const hl = getCompound(p.compoundId)?.halfLifeHours;
  if (!hl) return [];
  const mine = logs.filter((l) => l.protocolId === p.id).map((l) => ({ t: new Date(l.takenAt).getTime(), d: l.dose }));
  const end = Date.now() + 3 * DAY_MS;
  const start = end - days * DAY_MS;
  const out: { t: number; v: number }[] = [];
  for (let t = start; t <= end; t += stepHours * 3_600_000) {
    let v = 0;
    for (const m of mine) {
      if (m.t > t) continue;
      v += m.d * Math.pow(0.5, (t - m.t) / 3_600_000 / hl);
    }
    out.push({ t, v });
  }
  return out;
}
