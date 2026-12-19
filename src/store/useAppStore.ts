/**
 * App state: settings, activity history and the in-progress session. Persisted
 * to the device with AsyncStorage (localStorage on web). Nothing leaves the phone.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_CHALLENGE_POOL, getExercise } from '@/data/exercises';
import { buildCelebration, type Celebration } from '@/lib/encouragement';
import {
  compactLogs,
  computeStreak,
  countsByDay,
  countsFor,
  goalsResolver,
  recordFor,
} from '@/lib/progress';
import { SNOOZE_MINUTES } from '@/lib/schedule';
import { dateKey } from '@/lib/time';
import type {
  ActivityLog,
  Category,
  Counts,
  DndState,
  FeedbackSettings,
  Goals,
  ReminderSettings,
  Settings,
  SleepSettings,
  SlotKind,
  Snooze,
} from '@/lib/types';

export interface ActiveSession {
  category: Category;
  exerciseId?: string;
  startedAt: number;
}

export interface Toast {
  id: string;
  text: string;
}

export const GOAL_LIMITS: Record<Category, { min: number; max: number }> = {
  posture: { min: 1, max: 12 },
  stretch: { min: 1, max: 8 },
  calisthenics: { min: 1, max: 6 },
};

export const DEFAULT_SETTINGS: Settings = {
  sleep: { enabled: true, bedtime: '22:30', wakeTime: '07:00' },
  reminders: {
    posture: { enabled: true, intervalMin: 60 },
    stretch: { enabled: true, intervalMin: 120 },
    challenge: { enabled: true, times: ['12:30'] },
    morningKickoff: true,
    eveningNudge: true,
  },
  goals: { posture: 3, stretch: 2, calisthenics: 1 },
  feedback: { chime: true, haptics: true, voice: false },
  challengePool: DEFAULT_CHALLENGE_POOL,
};

interface PersistedState {
  settings: Settings;
  logs: ActivityLog[];
  /** Per-day counts for history older than the detailed logs. */
  archive: Record<string, Counts>;
  /** Goals as they were on each day, so changing goals never rewrites history. */
  dayGoals: Record<string, Goals>;
  activeSession: ActiveSession | null;
  challengeOverrides: Record<string, string>;
  snoozes: Snooze[];
  dnd: DndState;
  hasOnboarded: boolean;
}

export interface CompleteInput {
  category: Category;
  exerciseId?: string;
  reps?: number;
  durationSec?: number;
  startedAt?: number;
}

interface Actions {
  startSession: (category: Category, exerciseId?: string) => void;
  cancelSession: () => void;
  completeActivity: (input: CompleteInput) => Celebration;
  undoLog: (id: string) => void;
  dismissCelebration: () => void;
  showToast: (text: string) => void;
  clearToast: () => void;
  setSleep: (patch: Partial<SleepSettings>) => void;
  setReminders: (patch: Partial<ReminderSettings>) => void;
  setGoal: (category: Category, value: number) => void;
  setFeedback: (patch: Partial<FeedbackSettings>) => void;
  toggleChallenge: (exerciseId: string) => void;
  setChallengePool: (ids: string[]) => void;
  setChallengeOverride: (key: string, exerciseId: string | null) => void;
  setDnd: (dnd: DndState) => void;
  addSnooze: (kind: SlotKind, exerciseId?: string, minutes?: number) => number;
  pruneSnoozes: (nowMs: number) => void;
  completeOnboarding: () => void;
  compact: () => void;
  resetProgress: () => void;
}

export type AppState = PersistedState &
  Actions & {
    celebration: Celebration | null;
    toast: Toast | null;
  };

const makeId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

const initialPersisted: PersistedState = {
  settings: DEFAULT_SETTINGS,
  logs: [],
  archive: {},
  dayGoals: {},
  activeSession: null,
  challengeOverrides: {},
  snoozes: [],
  dnd: { until: null, indefinite: false },
  hasOnboarded: false,
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialPersisted,
      celebration: null,
      toast: null,

      startSession: (category, exerciseId) =>
        set({ activeSession: { category, exerciseId, startedAt: Date.now() } }),

      cancelSession: () => set({ activeSession: null }),

      completeActivity: ({ category, exerciseId, reps, durationSec, startedAt }) => {
        const state = get();
        const now = new Date();
        const key = dateKey(now);
        const dayGoals = state.dayGoals[key] ? state.dayGoals : { ...state.dayGoals, [key]: state.settings.goals };
        const goals = dayGoals[key];

        const before = countsByDay(state.logs, state.archive);
        const log: ActivityLog = {
          id: makeId(),
          category,
          exerciseId,
          dateKey: key,
          completedAt: now.getTime(),
          startedAt,
          reps: reps && reps > 0 ? Math.round(reps) : undefined,
          durationSec: durationSec && durationSec > 0 ? Math.round(durationSec) : undefined,
        };
        const logs = [...state.logs, log];
        const after = countsByDay(logs, state.archive);
        const streak = computeStreak(after, key, goalsResolver(dayGoals, state.settings.goals));

        const previousBestReps =
          exerciseId && log.reps
            ? state.logs.reduce((best, l) => (l.exerciseId === exerciseId ? Math.max(best, l.reps ?? 0) : best), 0)
            : undefined;

        const celebration = buildCelebration({
          id: log.id,
          category,
          exerciseName: category === 'posture' ? undefined : getExercise(exerciseId)?.name,
          before: countsFor(before, key),
          after: countsFor(after, key),
          goals,
          streak: streak.current,
          previousDailyRecord: recordFor(before, category, key),
          previousBestReps,
          reps: log.reps,
          seed: `${key}-${state.logs.length}`,
        });

        const session = state.activeSession;
        const sessionDone =
          session && session.category === category && (session.exerciseId ?? null) === (exerciseId ?? null);

        set({
          logs,
          dayGoals,
          celebration,
          activeSession: sessionDone ? null : session,
        });
        return celebration;
      },

      undoLog: (id) => set((s) => ({ logs: s.logs.filter((l) => l.id !== id) })),

      dismissCelebration: () => set({ celebration: null }),

      showToast: (text) => set({ toast: { id: makeId(), text } }),
      clearToast: () => set({ toast: null }),

      setSleep: (patch) => set((s) => ({ settings: { ...s.settings, sleep: { ...s.settings.sleep, ...patch } } })),

      setReminders: (patch) =>
        set((s) => ({ settings: { ...s.settings, reminders: { ...s.settings.reminders, ...patch } } })),

      setGoal: (category, value) =>
        set((s) => {
          const limits = GOAL_LIMITS[category];
          const goals = { ...s.settings.goals, [category]: clamp(value, limits.min, limits.max) };
          // Changing a goal applies from today onwards; past days keep theirs.
          return { settings: { ...s.settings, goals }, dayGoals: { ...s.dayGoals, [dateKey(new Date())]: goals } };
        }),

      setFeedback: (patch) =>
        set((s) => ({ settings: { ...s.settings, feedback: { ...s.settings.feedback, ...patch } } })),

      toggleChallenge: (exerciseId) =>
        set((s) => {
          const pool = s.settings.challengePool;
          const next = pool.includes(exerciseId) ? pool.filter((id) => id !== exerciseId) : [...pool, exerciseId];
          return { settings: { ...s.settings, challengePool: next } };
        }),

      setChallengePool: (ids) => set((s) => ({ settings: { ...s.settings, challengePool: ids } })),

      setChallengeOverride: (key, exerciseId) =>
        set((s) => {
          const overrides = { ...s.challengeOverrides };
          if (exerciseId) overrides[key] = exerciseId;
          else delete overrides[key];
          // Only keep recent picks around.
          const keys = Object.keys(overrides).sort();
          for (const k of keys.slice(0, Math.max(0, keys.length - 14))) delete overrides[k];
          return { challengeOverrides: overrides };
        }),

      setDnd: (dnd) => set({ dnd }),

      addSnooze: (kind, exerciseId, minutes = SNOOZE_MINUTES) => {
        const at = Date.now() + minutes * 60_000;
        set((s) => ({
          snoozes: [...s.snoozes.filter((z) => z.at > Date.now()), { id: `snooze-${makeId()}`, at, kind, exerciseId }],
        }));
        return at;
      },

      pruneSnoozes: (nowMs) =>
        set((s) => {
          const live = s.snoozes.filter((z) => z.at > nowMs);
          return live.length === s.snoozes.length ? s : { snoozes: live };
        }),

      completeOnboarding: () => set({ hasOnboarded: true }),

      compact: () => {
        const s = get();
        const result = compactLogs(s.logs, s.archive, dateKey(new Date()));
        if (result.changed) set({ logs: result.logs, archive: result.archive });
      },

      resetProgress: () =>
        set({ logs: [], archive: {}, dayGoals: {}, activeSession: null, challengeOverrides: {}, snoozes: [], celebration: null }),
    }),
    {
      name: 'limber-up-state',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s): PersistedState => ({
        settings: s.settings,
        logs: s.logs,
        archive: s.archive,
        dayGoals: s.dayGoals,
        activeSession: s.activeSession,
        challengeOverrides: s.challengeOverrides,
        snoozes: s.snoozes,
        dnd: s.dnd,
        hasOnboarded: s.hasOnboarded,
      }),
      // Fill in any settings added in later versions so old saves keep working.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PersistedState>;
        const ps = p.settings ?? ({} as Partial<Settings>);
        return {
          ...current,
          ...p,
          settings: {
            ...DEFAULT_SETTINGS,
            ...ps,
            sleep: { ...DEFAULT_SETTINGS.sleep, ...ps.sleep },
            reminders: {
              ...DEFAULT_SETTINGS.reminders,
              ...ps.reminders,
              posture: { ...DEFAULT_SETTINGS.reminders.posture, ...ps.reminders?.posture },
              stretch: { ...DEFAULT_SETTINGS.reminders.stretch, ...ps.reminders?.stretch },
              challenge: { ...DEFAULT_SETTINGS.reminders.challenge, ...ps.reminders?.challenge },
            },
            goals: { ...DEFAULT_SETTINGS.goals, ...ps.goals },
            feedback: { ...DEFAULT_SETTINGS.feedback, ...ps.feedback },
            challengePool: ps.challengePool ?? DEFAULT_SETTINGS.challengePool,
          },
        };
      },
    },
  ),
);
