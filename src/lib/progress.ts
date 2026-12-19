/** Day completion, streaks and the numbers behind the Progress screen. */
import { addDaysToKey, daysBetween, formatShortDate, weekdayLong } from './time';
import type { ActivityLog, Category, Counts, Goals } from './types';

export const emptyCounts = (): Counts => ({ posture: 0, stretch: 0, calisthenics: 0 });

export function totalOf(c: Counts): number {
  return c.posture + c.stretch + c.calisthenics;
}

/** Per-day counts from the detailed logs plus any archived (compacted) history. */
export function countsByDay(logs: ActivityLog[], archive: Record<string, Counts> = {}): Map<string, Counts> {
  const map = new Map<string, Counts>();
  for (const [key, counts] of Object.entries(archive)) map.set(key, { ...counts });
  for (const log of logs) {
    const counts = map.get(log.dateKey) ?? emptyCounts();
    counts[log.category] += 1;
    map.set(log.dateKey, counts);
  }
  return map;
}

export function countsFor(byDay: Map<string, Counts>, key: string): Counts {
  return byDay.get(key) ?? emptyCounts();
}

export function isComplete(counts: Counts | undefined, goals: Goals): boolean {
  if (!counts) return false;
  return (
    counts.posture >= goals.posture &&
    counts.stretch >= goals.stretch &&
    counts.calisthenics >= goals.calisthenics
  );
}

/** How many of the three categories have hit their goal (0-3). */
export function categoriesDone(counts: Counts, goals: Goals): number {
  return (
    Number(counts.posture >= goals.posture) +
    Number(counts.stretch >= goals.stretch) +
    Number(counts.calisthenics >= goals.calisthenics)
  );
}

export function remainingFor(counts: Counts, goals: Goals): Counts {
  return {
    posture: Math.max(0, goals.posture - counts.posture),
    stretch: Math.max(0, goals.stretch - counts.stretch),
    calisthenics: Math.max(0, goals.calisthenics - counts.calisthenics),
  };
}

export type GoalsForDay = (key: string) => Goals;

export function goalsResolver(dayGoals: Record<string, Goals>, current: Goals): GoalsForDay {
  return (key) => dayGoals[key] ?? current;
}

export interface StreakInfo {
  /** Consecutive complete days, ending today (if complete) or yesterday. */
  current: number;
  best: number;
  todayComplete: boolean;
  /** All-time number of complete days. */
  completeDays: number;
  /** True when yesterday completed the streak and today still needs doing. */
  atRisk: boolean;
}

const MAX_STREAK_SCAN = 20_000;

export function computeStreak(byDay: Map<string, Counts>, todayKey: string, goalsForDay: GoalsForDay): StreakInfo {
  const done = (key: string) => isComplete(byDay.get(key), goalsForDay(key));
  const todayComplete = done(todayKey);

  let current = 0;
  let cursor = todayComplete ? todayKey : addDaysToKey(todayKey, -1);
  while (current < MAX_STREAK_SCAN && done(cursor)) {
    current++;
    cursor = addDaysToKey(cursor, -1);
  }

  let best = 0;
  let run = 0;
  let lastDone: string | null = null;
  let completeDays = 0;
  const keys = [...byDay.keys()].filter((k) => k <= todayKey).sort();
  for (const key of keys) {
    if (!done(key)) continue;
    completeDays++;
    run = lastDone !== null && daysBetween(lastDone, key) === 1 ? run + 1 : 1;
    lastDone = key;
    if (run > best) best = run;
  }
  best = Math.max(best, current);

  return { current, best, todayComplete, completeDays, atRisk: !todayComplete && current > 0 };
}

export interface DayPoint extends Counts {
  key: string;
  total: number;
  complete: boolean;
}

/** One point per day for the last `days` days, oldest first, ending today. */
export function dailySeries(
  byDay: Map<string, Counts>,
  todayKey: string,
  days: number,
  goalsForDay: GoalsForDay,
): DayPoint[] {
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = addDaysToKey(todayKey, -i);
    const counts = countsFor(byDay, key);
    out.push({ key, ...counts, total: totalOf(counts), complete: isComplete(counts, goalsForDay(key)) });
  }
  return out;
}

export interface WindowTotals extends Counts {
  total: number;
  completeDays: number;
  activeDays: number;
}

export function windowTotals(points: DayPoint[]): WindowTotals {
  const totals: WindowTotals = { ...emptyCounts(), total: 0, completeDays: 0, activeDays: 0 };
  for (const p of points) {
    totals.posture += p.posture;
    totals.stretch += p.stretch;
    totals.calisthenics += p.calisthenics;
    totals.total += p.total;
    if (p.complete) totals.completeDays++;
    if (p.total > 0) totals.activeDays++;
  }
  return totals;
}

export interface WeekComparison {
  /** Last 7 days including today. */
  current: WindowTotals;
  /** The 7 days before that. */
  previous: WindowTotals;
}

export function compareWeeks(byDay: Map<string, Counts>, todayKey: string, goalsForDay: GoalsForDay): WeekComparison {
  const fourteen = dailySeries(byDay, todayKey, 14, goalsForDay);
  return { previous: windowTotals(fourteen.slice(0, 7)), current: windowTotals(fourteen.slice(7)) };
}

/** Percentage change, or null when there's no baseline. */
export function percentChange(previous: number, current: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

const LABEL: Record<Category, { one: string; many: string }> = {
  posture: { one: 'posture check', many: 'posture checks' },
  stretch: { one: 'stretch', many: 'stretches' },
  calisthenics: { one: 'calisthenics exercise', many: 'calisthenics exercises' },
};

export function plural(category: Category, n: number): string {
  return `${n} ${n === 1 ? LABEL[category].one : LABEL[category].many}`;
}

export interface Insight {
  id: string;
  tone: 'up' | 'steady' | 'down' | 'info';
  text: string;
}

/**
 * Plain-English improvement callouts, most motivating first. The headline one
 * compares today with the same day last week ("1 calisthenics then, 3 now").
 */
export function buildInsights(byDay: Map<string, Counts>, todayKey: string, goalsForDay: GoalsForDay): Insight[] {
  const insights: Insight[] = [];
  const today = countsFor(byDay, todayKey);
  const weekAgoKey = addDaysToKey(todayKey, -7);
  const weekAgo = countsFor(byDay, weekAgoKey);

  for (const cat of ['calisthenics', 'stretch', 'posture'] as Category[]) {
    if (today[cat] > weekAgo[cat] && today[cat] >= 2) {
      insights.push({
        id: `same-day-${cat}`,
        tone: 'up',
        text: `Last ${weekdayLong(weekAgoKey)}: ${plural(cat, weekAgo[cat])}. Today: ${today[cat]}. That's real progress.`,
      });
      break;
    }
  }

  const { current, previous } = compareWeeks(byDay, todayKey, goalsForDay);
  for (const cat of ['calisthenics', 'stretch', 'posture'] as Category[]) {
    const prev = previous[cat];
    const cur = current[cat];
    if (cur === 0 && prev === 0) continue;
    const change = percentChange(prev, cur);
    if (prev === 0) {
      insights.push({ id: `week-${cat}`, tone: 'up', text: `${plural(cat, cur)} this week, up from none the week before. That's how it starts.` });
    } else if (cur >= prev * 2) {
      insights.push({ id: `week-${cat}`, tone: 'up', text: `You've doubled your ${LABEL[cat].many}: ${prev} last week, ${cur} this week.` });
    } else if (change !== null && change > 0) {
      insights.push({ id: `week-${cat}`, tone: 'up', text: `${capitalise(LABEL[cat].many)} up ${change}% on last week (${prev} → ${cur}).` });
    } else if (change === 0) {
      insights.push({ id: `week-${cat}`, tone: 'steady', text: `Rock-steady ${LABEL[cat].many}: ${cur} this week, same as last.` });
    } else {
      insights.push({ id: `week-${cat}`, tone: 'down', text: `${capitalise(LABEL[cat].many)} dipped a little (${prev} → ${cur}). One today gets you back on track.` });
    }
  }

  if (current.completeDays > 0) {
    insights.push({
      id: 'complete-days',
      tone: current.completeDays >= previous.completeDays ? 'up' : 'info',
      text: `${current.completeDays} of the last 7 days fully complete${previous.completeDays ? ` (${previous.completeDays} the week before)` : ''}.`,
    });
  }

  const best = bestDay(byDay, todayKey);
  if (best && best.total >= 3) {
    insights.push({ id: 'best-day', tone: 'info', text: `Best day so far: ${best.total} activities on ${weekdayLong(best.key)} ${formatShortDate(best.key)}.` });
  }
  return insights;
}

export function bestDay(byDay: Map<string, Counts>, todayKey: string): { key: string; total: number } | null {
  let best: { key: string; total: number } | null = null;
  for (const [key, counts] of byDay) {
    if (key > todayKey) continue;
    const total = totalOf(counts);
    if (!best || total > best.total || (total === best.total && key > best.key)) best = { key, total };
  }
  return best;
}

/** Most of one category ever logged in a single day (excluding `excludeKey`). */
export function recordFor(byDay: Map<string, Counts>, category: Category, excludeKey?: string): number {
  let max = 0;
  for (const [key, counts] of byDay) {
    if (key === excludeKey) continue;
    if (counts[category] > max) max = counts[category];
  }
  return max;
}

export interface ExerciseDay {
  key: string;
  sets: number;
  reps: number;
  bestSetReps: number;
  durationSec: number;
}

/** Per-day history for one exercise, oldest first. */
export function exerciseHistory(logs: ActivityLog[], exerciseId: string): ExerciseDay[] {
  const map = new Map<string, ExerciseDay>();
  for (const log of logs) {
    if (log.exerciseId !== exerciseId) continue;
    const day = map.get(log.dateKey) ?? { key: log.dateKey, sets: 0, reps: 0, bestSetReps: 0, durationSec: 0 };
    day.sets += 1;
    day.reps += log.reps ?? 0;
    day.bestSetReps = Math.max(day.bestSetReps, log.reps ?? 0);
    day.durationSec += log.durationSec ?? 0;
    map.set(log.dateKey, day);
  }
  return [...map.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
}

export interface ExerciseSummary {
  exerciseId: string;
  times: number;
  totalReps: number;
  bestSetReps: number;
  lastKey: string;
}

export function exerciseSummaries(logs: ActivityLog[], category?: Category): ExerciseSummary[] {
  const map = new Map<string, ExerciseSummary>();
  for (const log of logs) {
    if (!log.exerciseId || (category && log.category !== category)) continue;
    const s = map.get(log.exerciseId) ?? { exerciseId: log.exerciseId, times: 0, totalReps: 0, bestSetReps: 0, lastKey: log.dateKey };
    s.times += 1;
    s.totalReps += log.reps ?? 0;
    s.bestSetReps = Math.max(s.bestSetReps, log.reps ?? 0);
    if (log.dateKey > s.lastKey) s.lastKey = log.dateKey;
    map.set(log.exerciseId, s);
  }
  return [...map.values()].sort((a, b) => b.times - a.times || (a.lastKey < b.lastKey ? 1 : -1));
}

/**
 * Keeps storage small: detailed logs older than `keepDays` are folded into
 * per-day counts, which is all the streak, calendar and charts need.
 */
export function compactLogs(
  logs: ActivityLog[],
  archive: Record<string, Counts>,
  todayKey: string,
  keepDays = 180,
): { logs: ActivityLog[]; archive: Record<string, Counts>; changed: boolean } {
  const cutoff = addDaysToKey(todayKey, -keepDays);
  const old = logs.filter((l) => l.dateKey < cutoff);
  if (old.length === 0) return { logs, archive, changed: false };
  const nextArchive: Record<string, Counts> = { ...archive };
  for (const log of old) {
    const counts = nextArchive[log.dateKey] ? { ...nextArchive[log.dateKey] } : emptyCounts();
    counts[log.category] += 1;
    nextArchive[log.dateKey] = counts;
  }
  return { logs: logs.filter((l) => l.dateKey >= cutoff), archive: nextArchive, changed: true };
}

export const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000];

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
