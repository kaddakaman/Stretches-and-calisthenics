/** Works out which celebration to show after an activity is completed. */
import { CHEERS, MILESTONE_MESSAGES } from '../data/messages';
import { STREAK_MILESTONES } from './progress';
import { fillTemplate, pickSeeded } from './random';
import type { Category, Counts, Goals } from './types';

export type CelebrationTier = 'small' | 'goal' | 'day' | 'milestone';

export interface Celebration {
  id: string;
  tier: CelebrationTier;
  category: Category;
  title: string;
  message: string;
  /** Extra line, e.g. the streak or a personal best. */
  detail?: string;
  streak: number;
  counts: Counts;
  goals: Goals;
}

export interface CelebrationInput {
  id: string;
  category: Category;
  exerciseName?: string;
  before: Counts;
  after: Counts;
  goals: Goals;
  /** Streak after this activity was logged. */
  streak: number;
  /** Most of this category in any previous single day. */
  previousDailyRecord: number;
  /** Best reps for this exercise before today, if it's rep-based. */
  previousBestReps?: number;
  reps?: number;
  seed: string;
}

const CATEGORY_WORD: Record<Category, string> = {
  posture: 'Posture',
  stretch: 'Stretch',
  calisthenics: 'Calisthenics',
};

function meets(c: Counts, g: Goals): boolean {
  return c.posture >= g.posture && c.stretch >= g.stretch && c.calisthenics >= g.calisthenics;
}

export function buildCelebration(input: CelebrationInput): Celebration {
  const { category, before, after, goals, streak, seed } = input;
  const wasComplete = meets(before, goals);
  const nowComplete = meets(after, goals);
  const goalJustMet = before[category] < goals[category] && after[category] >= goals[category];
  const firstToday = before.posture + before.stretch + before.calisthenics === 0;

  const base = {
    id: input.id,
    category,
    streak,
    counts: after,
    goals,
  };

  let detail: string | undefined;
  if (input.reps && input.previousBestReps !== undefined && input.reps > input.previousBestReps && input.previousBestReps > 0) {
    detail = `New personal best: ${input.reps} reps${input.exerciseName ? ` of ${input.exerciseName}` : ''}!`;
  } else if (category === 'calisthenics' && after.calisthenics > input.previousDailyRecord && input.previousDailyRecord > 0) {
    detail = `New record: ${after.calisthenics} calisthenics in one day!`;
  }

  if (nowComplete && !wasComplete) {
    if (STREAK_MILESTONES.includes(streak)) {
      return {
        ...base,
        tier: 'milestone',
        title: `${streak}-day streak!`,
        message: MILESTONE_MESSAGES[streak] ?? `${streak} days in a row. Incredible consistency.`,
        detail: detail ?? 'Day complete: posture, stretches and calisthenics all done.',
      };
    }
    return {
      ...base,
      tier: 'day',
      title: 'Day complete!',
      message: pickSeeded(CHEERS.dayComplete, `${seed}-day`),
      detail: detail ?? (streak > 1 ? `${streak}-day streak and counting. 🔥` : 'Day one of a brand-new streak. Let’s go!'),
    };
  }

  if (goalJustMet) {
    const n = goals[category];
    return {
      ...base,
      tier: 'goal',
      title: `${CATEGORY_WORD[category]} goal done`,
      message: fillTemplate(pickSeeded(CHEERS.goalMet, `${seed}-goal`), {
        category: CATEGORY_WORD[category],
        n,
      }),
      detail: detail ?? remainingLine(after, goals),
    };
  }

  if (wasComplete) {
    return {
      ...base,
      tier: 'small',
      title: 'Bonus!',
      message: pickSeeded(CHEERS.bonus, `${seed}-bonus`),
      detail,
    };
  }

  const pool = firstToday ? CHEERS.firstOfDay : CHEERS[category];
  return {
    ...base,
    tier: 'small',
    title: input.exerciseName ? `${input.exerciseName} done` : `${CATEGORY_WORD[category]} done`,
    message: pickSeeded(pool, `${seed}-cheer`),
    detail: detail ?? remainingLine(after, goals),
  };
}

/** "Still to go today: 1 stretch and your calisthenics." */
export function remainingLine(counts: Counts, goals: Goals): string | undefined {
  const parts: string[] = [];
  const p = goals.posture - counts.posture;
  const s = goals.stretch - counts.stretch;
  const c = goals.calisthenics - counts.calisthenics;
  if (p > 0) parts.push(`${p} posture check${p === 1 ? '' : 's'}`);
  if (s > 0) parts.push(`${s} stretch${s === 1 ? '' : 'es'}`);
  if (c > 0) parts.push(c === 1 ? 'your calisthenics' : `${c} calisthenics`);
  if (parts.length === 0) return undefined;
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `Still to go today: ${list}.`;
}
