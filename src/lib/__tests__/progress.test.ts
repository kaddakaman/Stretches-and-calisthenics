import { describe, expect, it } from '@jest/globals';

import { buildCelebration, remainingLine } from '../encouragement';
import {
  buildInsights,
  compactLogs,
  compareWeeks,
  computeStreak,
  countsByDay,
  dailySeries,
  exerciseHistory,
  goalsResolver,
  isComplete,
} from '../progress';
import { challengeIdForDay, suggestStretch } from '../suggest';
import { addDaysToKey, dateKey, daysBetween, formatClock, parseHHMM, toHHMM } from '../time';
import type { ActivityLog, Category, Goals } from '../types';
import { CALISTHENICS, EXERCISES, STRETCHES, getExercise } from '../../data/exercises';

const goals: Goals = { posture: 2, stretch: 1, calisthenics: 1 };
const today = '2026-12-19';
let seq = 0;

function log(key: string, category: Category, extra: Partial<ActivityLog> = {}): ActivityLog {
  seq++;
  return { id: `l${seq}`, category, dateKey: key, completedAt: seq, ...extra };
}

function fullDay(key: string): ActivityLog[] {
  return [log(key, 'posture'), log(key, 'posture'), log(key, 'stretch'), log(key, 'calisthenics')];
}

describe('time helpers', () => {
  it('formats and parses clock times', () => {
    expect(parseHHMM('07:30')).toBe(450);
    expect(toHHMM(450)).toBe('07:30');
    expect(toHHMM(1500)).toBe('01:00');
    expect(formatClock(0)).toBe('12:00 am');
    expect(formatClock(750)).toBe('12:30 pm');
    expect(formatClock(1350)).toBe('10:30 pm');
  });

  it('does day maths across months and years', () => {
    expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToKey('2027-03-01', -1)).toBe('2027-02-28');
    expect(daysBetween('2026-12-25', '2027-01-01')).toBe(7);
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('day completion and streaks', () => {
  it('needs every goal met to complete a day', () => {
    expect(isComplete({ posture: 2, stretch: 1, calisthenics: 1 }, goals)).toBe(true);
    expect(isComplete({ posture: 5, stretch: 3, calisthenics: 0 }, goals)).toBe(false);
  });

  it('counts the streak through yesterday while today is still in progress', () => {
    const logs = [...fullDay('2026-12-16'), ...fullDay('2026-12-17'), ...fullDay('2026-12-18'), log(today, 'posture')];
    const streak = computeStreak(countsByDay(logs), today, () => goals);
    expect(streak.current).toBe(3);
    expect(streak.todayComplete).toBe(false);
    expect(streak.atRisk).toBe(true);
  });

  it('includes today once it is complete, and tracks the best run', () => {
    const logs = [
      ...fullDay('2026-12-01'),
      ...fullDay('2026-12-02'),
      ...fullDay('2026-12-03'),
      ...fullDay('2026-12-04'),
      log('2026-12-05', 'stretch'), // incomplete day breaks the run
      ...fullDay('2026-12-18'),
      ...fullDay(today),
    ];
    const streak = computeStreak(countsByDay(logs), today, () => goals);
    expect(streak.current).toBe(2);
    expect(streak.best).toBe(4);
    expect(streak.completeDays).toBe(6);
  });

  it('resets when yesterday was missed', () => {
    const logs = [...fullDay('2026-12-16'), ...fullDay('2026-12-17')];
    expect(computeStreak(countsByDay(logs), today, () => goals).current).toBe(0);
  });

  it('judges past days by the goals that applied that day', () => {
    const logs = [log('2026-12-18', 'posture'), log('2026-12-18', 'stretch'), log('2026-12-18', 'calisthenics')];
    const resolver = goalsResolver({ '2026-12-18': { posture: 1, stretch: 1, calisthenics: 1 } }, goals);
    expect(computeStreak(countsByDay(logs), today, resolver).current).toBe(1);
  });
});

describe('stats', () => {
  it('builds a daily series ending today', () => {
    const series = dailySeries(countsByDay([log(today, 'calisthenics')]), today, 7, () => goals);
    expect(series).toHaveLength(7);
    expect(series[6]).toMatchObject({ key: today, calisthenics: 1, total: 1, complete: false });
    expect(series[0].key).toBe('2026-12-13');
  });

  it('compares this week with last week', () => {
    const logs = [log('2026-12-08', 'calisthenics'), log('2026-12-15', 'calisthenics'), log('2026-12-16', 'calisthenics'), log(today, 'calisthenics')];
    const cmp = compareWeeks(countsByDay(logs), today, () => goals);
    expect(cmp.previous.calisthenics).toBe(1);
    expect(cmp.current.calisthenics).toBe(3);
  });

  it('calls out “one a week ago, three today” style improvements', () => {
    const logs = [
      log('2026-12-12', 'calisthenics'),
      log(today, 'calisthenics'),
      log(today, 'calisthenics'),
      log(today, 'calisthenics'),
    ];
    const insights = buildInsights(countsByDay(logs), today, () => goals);
    expect(insights[0].text).toContain('Today: 3');
    expect(insights[0].text).toContain('1 calisthenics exercise');
  });

  it('tracks per-exercise reps over time', () => {
    const logs = [
      log('2026-12-10', 'calisthenics', { exerciseId: 'squat', reps: 10 }),
      log(today, 'calisthenics', { exerciseId: 'squat', reps: 12 }),
      log(today, 'calisthenics', { exerciseId: 'squat', reps: 15 }),
    ];
    const history = exerciseHistory(logs, 'squat');
    expect(history).toEqual([
      { key: '2026-12-10', sets: 1, reps: 10, bestSetReps: 10, durationSec: 0 },
      { key: today, sets: 2, reps: 27, bestSetReps: 15, durationSec: 0 },
    ]);
  });

  it('compacts old logs into per-day counts without losing streak data', () => {
    const logs = [...fullDay('2026-01-01'), ...fullDay(today)];
    const { logs: kept, archive, changed } = compactLogs(logs, {}, today, 180);
    expect(changed).toBe(true);
    expect(kept).toHaveLength(4);
    expect(archive['2026-01-01']).toEqual({ posture: 2, stretch: 1, calisthenics: 1 });
    expect(computeStreak(countsByDay(kept, archive), today, () => goals).completeDays).toBe(2);
  });
});

describe('celebrations', () => {
  const base = { id: 'x', goals, streak: 0, previousDailyRecord: 0, seed: 's' };

  it('celebrates completing the day with the streak', () => {
    const c = buildCelebration({
      ...base,
      category: 'calisthenics',
      before: { posture: 2, stretch: 1, calisthenics: 0 },
      after: { posture: 2, stretch: 1, calisthenics: 1 },
      streak: 5,
    });
    expect(c.tier).toBe('day');
    expect(c.detail).toContain('5-day streak');
  });

  it('marks streak milestones', () => {
    const c = buildCelebration({
      ...base,
      category: 'posture',
      before: { posture: 1, stretch: 1, calisthenics: 1 },
      after: { posture: 2, stretch: 1, calisthenics: 1 },
      streak: 7,
    });
    expect(c.tier).toBe('milestone');
    expect(c.title).toBe('7-day streak!');
  });

  it('celebrates a category goal and says what is left', () => {
    const c = buildCelebration({
      ...base,
      category: 'stretch',
      before: { posture: 0, stretch: 0, calisthenics: 0 },
      after: { posture: 0, stretch: 1, calisthenics: 0 },
    });
    expect(c.tier).toBe('goal');
    expect(c.detail).toBe('Still to go today: 2 posture checks and your calisthenics.');
  });

  it('spots personal bests', () => {
    const c = buildCelebration({
      ...base,
      category: 'calisthenics',
      exerciseName: 'Squat',
      before: { posture: 0, stretch: 0, calisthenics: 1 },
      after: { posture: 0, stretch: 0, calisthenics: 2 },
      reps: 20,
      previousBestReps: 15,
    });
    expect(c.detail).toContain('New personal best: 20 reps');
  });

  it('writes a readable remaining line', () => {
    expect(remainingLine({ posture: 2, stretch: 1, calisthenics: 1 }, goals)).toBeUndefined();
    expect(remainingLine({ posture: 1, stretch: 1, calisthenics: 1 }, goals)).toBe('Still to go today: 1 posture check.');
  });
});

describe('library and suggestions', () => {
  it('has unique ids and complete instructions', () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    expect(ids.size).toBe(EXERCISES.length);
    for (const e of EXERCISES) {
      expect(e.steps.length).toBeGreaterThanOrEqual(3);
      expect(e.tips.length).toBeGreaterThanOrEqual(1);
      if (e.easierId) expect(getExercise(e.easierId)).toBeDefined();
      if (e.harderId) expect(getExercise(e.harderId)).toBeDefined();
    }
    expect(STRETCHES.every((s) => s.kind === 'stretch')).toBe(true);
    expect(CALISTHENICS.every((s) => s.kind === 'calisthenics')).toBe(true);
  });

  it('covers neck, shoulders, back and legs with stretches', () => {
    const areas = new Set(STRETCHES.flatMap((s) => s.targets));
    for (const a of ['neck', 'shoulders', 'upperBack', 'lowerBack', 'hamstrings', 'quads', 'calves'] as const) {
      expect(areas.has(a)).toBe(true);
    }
  });

  it('rotates the daily challenge through the pool, honouring a manual pick', () => {
    const pool = ['a', 'b', 'c'];
    const picks = [0, 1, 2].map((i) => challengeIdForDay(pool, addDaysToKey(today, i), {}));
    expect(new Set(picks).size).toBe(3);
    expect(challengeIdForDay(pool, today, { [today]: 'z' })).toBe('z');
    expect(challengeIdForDay([], today, {})).toBeUndefined();
  });

  it('suggests a stretch that fits the time of day, deterministically', () => {
    const morning = suggestStretch(STRETCHES, today, parseHHMM('08:00'));
    expect(morning.targets.some((t) => ['neck', 'shoulders', 'upperBack', 'calves'].includes(t))).toBe(true);
    expect(suggestStretch(STRETCHES, today, parseHHMM('08:00')).id).toBe(morning.id);
  });
});
