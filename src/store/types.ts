import type { DoseUnit } from '@/data/library';

export type ScheduleKind = 'daily' | 'interval' | 'weekdays';

export type Schedule = {
  kind: ScheduleKind;
  /** every N days when kind === 'interval' (2 = every other day, 7 = weekly) */
  intervalDays?: number;
  /** 0 = Sunday ... 6 = Saturday when kind === 'weekdays' */
  weekdays?: number[];
};

export type Protocol = {
  id: string;
  compoundId: string | null;
  name: string;
  dose: number;
  unit: DoseUnit;
  /** optional, user-entered syringe units for display only */
  syringeUnits?: number;
  schedule: Schedule;
  /** HH:MM, 24h */
  time: string;
  /** YYYY-MM-DD */
  startDate: string;
  color: string;
  active: boolean;
  trackSites: boolean;
  notes?: string;
  createdAt: string;
};

export type DoseLog = {
  id: string;
  protocolId: string;
  takenAt: string;
  dose: number;
  unit: DoseUnit;
  site?: string;
  note?: string;
};

export type Supply = {
  id: string;
  protocolId: string;
  label: string;
  totalAmount: number;
  remaining: number;
  unit: DoseUnit;
  openedAt: string;
};

export type WeightEntry = { id: string; date: string; kg: number };
export type WaistEntry = { id: string; date: string; cm: number };
/** uri is local to the device that took it; remotePath is the private copy on the Trckr server. */
export type ProgressPhoto = { id: string; date: string; uri: string; remotePath?: string };
export type CheckIn = { id: string; date: string; mood: number; energy: number; sideEffects: string[]; note?: string };

export type Goal = 'lose_weight' | 'recovery' | 'longevity' | 'performance' | 'track_rx';
export type WeightUnit = 'lb' | 'kg';

export type Profile = {
  name: string;
  handle: string;
  goals: Goal[];
  interests: string[];
  weightUnit: WeightUnit;
  startWeightKg?: number;
  goalWeightKg?: number;
  reminderTime: string;
  remindersEnabled: boolean;
  acceptedDisclaimerAt?: string;
  acceptedCommunityTermsAt?: string;
};
