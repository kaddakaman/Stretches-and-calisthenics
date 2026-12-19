/** Pure glue between the store and the reminder planner, shared by the native and web services. */
import { countsByDay, countsFor, goalsResolver, isComplete } from '@/lib/progress';
import { planReminders, type Plan } from '@/lib/schedule';
import { dateKey } from '@/lib/time';
import type { AppState } from '@/store/useAppStore';

export type SyncSnapshot = Pick<
  AppState,
  'settings' | 'logs' | 'archive' | 'dayGoals' | 'dnd' | 'snoozes' | 'challengeOverrides'
>;

export function planFromState(state: SyncSnapshot, now: Date): Plan {
  const key = dateKey(now);
  const byDay = countsByDay(state.logs, state.archive);
  const goals = goalsResolver(state.dayGoals, state.settings.goals)(key);
  return planReminders({
    now,
    sleep: state.settings.sleep,
    reminders: state.settings.reminders,
    dnd: state.dnd,
    todayComplete: isComplete(countsFor(byDay, key), goals),
    snoozes: state.snoozes,
  });
}
