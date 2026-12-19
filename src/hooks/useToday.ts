import { useMemo } from 'react';

import { CALISTHENICS, getExercise } from '@/data/exercises';
import {
  computeStreak,
  countsByDay,
  countsFor,
  goalsResolver,
  isComplete,
  remainingFor,
} from '@/lib/progress';
import { challengeIdForDay } from '@/lib/suggest';
import { dateKey } from '@/lib/time';
import { useAppStore } from '@/store/useAppStore';

/** Everything the app needs to know about "today", derived from the store. */
export function useToday(now: number) {
  const logs = useAppStore((s) => s.logs);
  const archive = useAppStore((s) => s.archive);
  const dayGoals = useAppStore((s) => s.dayGoals);
  const goalsSetting = useAppStore((s) => s.settings.goals);
  const pool = useAppStore((s) => s.settings.challengePool);
  const overrides = useAppStore((s) => s.challengeOverrides);

  const todayKey = dateKey(new Date(now));

  return useMemo(() => {
    const byDay = countsByDay(logs, archive);
    const resolver = goalsResolver(dayGoals, goalsSetting);
    const goals = resolver(todayKey);
    const counts = countsFor(byDay, todayKey);
    const streak = computeStreak(byDay, todayKey, resolver);
    const validPool = pool.filter((id) => getExercise(id));
    const challengeId = challengeIdForDay(validPool.length ? validPool : [CALISTHENICS[1].id], todayKey, overrides);
    const todayLogs = logs.filter((l) => l.dateKey === todayKey).sort((a, b) => b.completedAt - a.completedAt);
    return {
      todayKey,
      byDay,
      resolver,
      goals,
      counts,
      remaining: remainingFor(counts, goals),
      complete: isComplete(counts, goals),
      streak,
      challenge: getExercise(challengeId),
      todayLogs,
    };
  }, [logs, archive, dayGoals, goalsSetting, pool, overrides, todayKey]);
}
