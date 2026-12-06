import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { uid } from '@/lib/util';
import type { CheckIn, DoseLog, Profile, ProgressPhoto, Protocol, Supply, WaistEntry, WeightEntry } from '@/store/types';

type State = {
  hydrated: boolean;
  onboarded: boolean;
  isPro: boolean;
  exitOfferShown: boolean;
  profile: Profile;
  protocols: Protocol[];
  logs: DoseLog[];
  supplies: Supply[];
  weights: WeightEntry[];
  waists: WaistEntry[];
  photos: ProgressPhoto[];
  checkIns: CheckIn[];
};

type Actions = {
  setHydrated: () => void;
  completeOnboarding: () => void;
  setPro: (v: boolean) => void;
  markExitOfferShown: () => void;
  updateProfile: (p: Partial<Profile>) => void;
  upsertProtocol: (p: Omit<Protocol, 'id' | 'createdAt'> & { id?: string }) => string;
  deleteProtocol: (id: string) => void;
  logDose: (l: Omit<DoseLog, 'id'>) => void;
  updateLog: (id: string, patch: Partial<DoseLog>) => void;
  deleteLog: (id: string) => void;
  upsertSupply: (s: Omit<Supply, 'id'> & { id?: string }) => void;
  deleteSupply: (id: string) => void;
  addWeight: (kg: number, date?: string) => void;
  deleteWeight: (id: string) => void;
  addWaist: (cm: number) => void;
  addPhoto: (uri: string) => void;
  deletePhoto: (id: string) => void;
  addCheckIn: (c: Omit<CheckIn, 'id' | 'date'>) => void;
  resetAll: () => void;
};

const initialProfile: Profile = {
  name: '',
  handle: '',
  goals: [],
  interests: [],
  weightUnit: 'lb',
  reminderTime: '08:00',
  remindersEnabled: true,
};

const initial: Omit<State, 'hydrated'> = {
  onboarded: false,
  isPro: false,
  exitOfferShown: false,
  profile: initialProfile,
  protocols: [],
  logs: [],
  supplies: [],
  weights: [],
  waists: [],
  photos: [],
  checkIns: [],
};

export const useStore = create<State & Actions>()(
  persist(
    (set) => ({
      ...initial,
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),
      completeOnboarding: () => set({ onboarded: true }),
      setPro: (v) => set({ isPro: v }),
      markExitOfferShown: () => set({ exitOfferShown: true }),
      updateProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),

      upsertProtocol: (p) => {
        const id = p.id ?? uid();
        set((s) => {
          const exists = s.protocols.find((x) => x.id === id);
          const next: Protocol = { ...(exists ?? { createdAt: new Date().toISOString() }), ...p, id } as Protocol;
          return { protocols: exists ? s.protocols.map((x) => (x.id === id ? next : x)) : [...s.protocols, next] };
        });
        return id;
      },
      deleteProtocol: (id) =>
        set((s) => ({
          protocols: s.protocols.filter((p) => p.id !== id),
          logs: s.logs.filter((l) => l.protocolId !== id),
          supplies: s.supplies.filter((x) => x.protocolId !== id),
        })),

      logDose: (l) => {
        const log: DoseLog = { ...l, id: uid() };
        set((s) => ({
          logs: [log, ...s.logs].sort((a, b) => b.takenAt.localeCompare(a.takenAt)),
          supplies: s.supplies.map((x) =>
            x.protocolId === l.protocolId && x.unit === l.unit ? { ...x, remaining: Math.max(0, x.remaining - l.dose) } : x,
          ),
        }));
      },
      updateLog: (id, patch) =>
        set((s) => {
          const old = s.logs.find((l) => l.id === id);
          if (!old) return s;
          const next = { ...old, ...patch };
          const delta = old.unit === next.unit ? next.dose - old.dose : 0;
          return {
            logs: s.logs.map((l) => (l.id === id ? next : l)).sort((a, b) => b.takenAt.localeCompare(a.takenAt)),
            supplies: s.supplies.map((x) =>
              x.protocolId === old.protocolId && x.unit === old.unit ? { ...x, remaining: Math.max(0, x.remaining - delta) } : x,
            ),
          };
        }),
      deleteLog: (id) =>
        set((s) => {
          const old = s.logs.find((l) => l.id === id);
          return {
            logs: s.logs.filter((l) => l.id !== id),
            supplies: old
              ? s.supplies.map((x) =>
                  x.protocolId === old.protocolId && x.unit === old.unit ? { ...x, remaining: Math.min(x.totalAmount, x.remaining + old.dose) } : x,
                )
              : s.supplies,
          };
        }),

      upsertSupply: (sup) => {
        const id = sup.id ?? uid();
        set((s) => {
          const exists = s.supplies.some((x) => x.id === id);
          const next = { ...sup, id } as Supply;
          return { supplies: exists ? s.supplies.map((x) => (x.id === id ? next : x)) : [...s.supplies, next] };
        });
      },
      deleteSupply: (id) => set((s) => ({ supplies: s.supplies.filter((x) => x.id !== id) })),

      addWeight: (kg, date) =>
        set((s) => {
          const entry = { id: uid(), date: date ?? new Date().toISOString(), kg };
          const weights = [...s.weights, entry].sort((a, b) => a.date.localeCompare(b.date));
          const profile = s.profile.startWeightKg ? s.profile : { ...s.profile, startWeightKg: kg };
          return { weights, profile };
        }),
      deleteWeight: (id) => set((s) => ({ weights: s.weights.filter((w) => w.id !== id) })),
      addWaist: (cm) => set((s) => ({ waists: [...s.waists, { id: uid(), date: new Date().toISOString(), cm }] })),
      addPhoto: (uri) => set((s) => ({ photos: [...s.photos, { id: uid(), date: new Date().toISOString(), uri }] })),
      deletePhoto: (id) => set((s) => ({ photos: s.photos.filter((p) => p.id !== id) })),
      addCheckIn: (c) => set((s) => ({ checkIns: [{ ...c, id: uid(), date: new Date().toISOString() }, ...s.checkIns] })),
      resetAll: () => set({ ...initial, hydrated: true, profile: { ...initialProfile } }),
    }),
    {
      name: 'trckr-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ hydrated: _h, ...rest }) => rest,
      onRehydrateStorage: () => (state) => state?.setHydrated(),
      version: 1,
    },
  ),
);

export const useWeightUnit = () => useStore((s) => s.profile.weightUnit);
