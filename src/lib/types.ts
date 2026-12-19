/** Shared domain types. Kept free of React / Expo imports so the logic is unit-testable. */

export type Category = 'posture' | 'stretch' | 'calisthenics';

/** The three repeating reminder streams. */
export type SlotKind = 'posture' | 'stretch' | 'challenge';

/** Counts per category, also used for daily goals. */
export interface Counts {
  posture: number;
  stretch: number;
  calisthenics: number;
}

export type Goals = Counts;

export interface SleepSettings {
  /** When off, reminders may arrive at any hour. */
  enabled: boolean;
  /** "HH:MM", 24-hour. */
  bedtime: string;
  /** "HH:MM", 24-hour. */
  wakeTime: string;
}

export interface ReminderSettings {
  posture: { enabled: boolean; intervalMin: number };
  stretch: { enabled: boolean; intervalMin: number };
  challenge: { enabled: boolean; times: string[] };
  /** A heads-up with the day's challenge shortly after waking. */
  morningKickoff: boolean;
  /** An evening nudge if the day isn't complete yet. */
  eveningNudge: boolean;
}

export interface DndState {
  /** Epoch ms when Do Not Disturb ends, or null when off. */
  until: number | null;
  /** Paused until the user turns it off again. */
  indefinite: boolean;
}

export interface FeedbackSettings {
  chime: boolean;
  haptics: boolean;
  voice: boolean;
}

export interface Settings {
  sleep: SleepSettings;
  reminders: ReminderSettings;
  goals: Goals;
  feedback: FeedbackSettings;
  /** Calisthenics exercise ids the daily challenge rotates through. */
  challengePool: string[];
}

export interface ActivityLog {
  id: string;
  category: Category;
  /** Exercise id, or a posture routine id. */
  exerciseId?: string;
  /** Local day the activity counts towards ("YYYY-MM-DD"). */
  dateKey: string;
  completedAt: number;
  startedAt?: number;
  reps?: number;
  durationSec?: number;
}

export interface Snooze {
  id: string;
  at: number;
  kind: SlotKind;
  exerciseId?: string;
}

export const CATEGORIES: readonly Category[] = ['posture', 'stretch', 'calisthenics'];
