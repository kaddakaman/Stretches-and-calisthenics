import type { ComponentProps } from 'react';
import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type BodyArea =
  | 'neck'
  | 'shoulders'
  | 'upperBack'
  | 'lowerBack'
  | 'chest'
  | 'arms'
  | 'wrists'
  | 'core'
  | 'hips'
  | 'glutes'
  | 'hamstrings'
  | 'quads'
  | 'calves'
  | 'fullBody';

export type Difficulty = 'gentle' | 'easy' | 'moderate';

export type ExerciseKind = 'stretch' | 'calisthenics';

/**
 * How much to do.
 * - reps: sets x reps (perSide: do the reps on each side)
 * - hold: hold for `seconds`, on each side if `sides` is 2, `rounds` times
 * - timed: keep moving for `seconds`
 */
export type Dose =
  | { kind: 'reps'; sets: number; reps: number; perSide?: boolean; holdSec?: number }
  | { kind: 'hold'; seconds: number; sides?: 1 | 2; rounds?: number }
  | { kind: 'timed'; seconds: number };

export interface Exercise {
  id: string;
  name: string;
  kind: ExerciseKind;
  targets: BodyArea[];
  difficulty: Difficulty;
  dose: Dose;
  /** One-line description shown on cards. */
  summary: string;
  /** How to do it, in order. */
  steps: string[];
  /** Form cues that make it work. */
  tips: string[];
  /** Common mistakes to avoid. */
  mistakes: string[];
  /** Exercise id of an easier / harder progression. */
  easierId?: string;
  harderId?: string;
  /** Free-text progression when there's no separate exercise for it. */
  easierTip?: string;
  harderTip?: string;
  equipment?: string;
  safety?: string;
  icon: IconName;
}
