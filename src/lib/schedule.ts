/**
 * Reminder planning. Pure functions only: they decide WHEN reminders fire, and
 * services/notifications.ts turns the plan into real OS notifications.
 *
 * Strategy
 * - Each reminder stream (posture, stretch, challenge) becomes a set of clock
 *   times inside the awake window (wake time -> bedtime). They're scheduled as
 *   DAILY repeating notifications, so they keep firing even if the app isn't
 *   opened for days.
 * - Reminders that would land within MIN_GAP_MINUTES of each other are merged,
 *   keeping the bigger task (challenge > stretch > posture), so you get one
 *   ping instead of two.
 * - iOS only keeps 64 pending notifications per app, so repeating slots are
 *   capped at MAX_DAILY_SLOTS (posture checks are thinned first) and the rest of
 *   the budget goes to one-off notifications for the next week: the morning
 *   kick-off, the evening nudge and any snoozes.
 * - Do Not Disturb with an end time: a repeating slot whose next occurrence
 *   falls inside the pause is swapped for a one-off at its first occurrence
 *   after the pause. The next sync (any app open) turns it back into a daily one.
 * - Indefinite Do Not Disturb schedules nothing at all.
 */
import {
  addDaysToKey,
  atMinute,
  clockDistance,
  dateKey,
  MINUTES_PER_DAY,
  minuteOfDay,
  nextOccurrence,
  parseHHMM,
  toHHMM,
} from './time';
import type { DndState, ReminderSettings, SleepSettings, SlotKind, Snooze } from './types';

export const POSTURE_INTERVALS = [30, 45, 60, 90, 120, 180] as const;
export const STRETCH_INTERVALS = [60, 90, 120, 180, 240] as const;
export const MAX_CHALLENGE_TIMES = 3;
export const MAX_DAILY_SLOTS = 44;
export const MAX_SNOOZES = 3;
export const MAX_TOTAL_SCHEDULED = 60;
export const ONE_OFF_DAYS = 7;
export const MIN_GAP_MINUTES = 15;
/** No repeating reminders in the last few minutes before bed. */
export const BEDTIME_BUFFER_MINUTES = 15;
export const KICKOFF_DELAY_MINUTES = 15;
export const NUDGE_LEAD_MINUTES = 60;
export const SNOOZE_MINUTES = 30;

const PRIORITY: Record<SlotKind, number> = { challenge: 3, stretch: 2, posture: 1 };

export interface AwakeWindow {
  /** Minute of day you wake. */
  start: number;
  /** Minutes from midnight of the wake day; above 1440 when bedtime is after midnight. */
  end: number;
}

export function awakeWindow(sleep: SleepSettings): AwakeWindow {
  if (!sleep.enabled) return { start: 0, end: MINUTES_PER_DAY };
  const wake = parseHHMM(sleep.wakeTime);
  const bed = parseHHMM(sleep.bedtime);
  if (bed === wake) return { start: wake, end: wake + MINUTES_PER_DAY };
  return { start: wake, end: bed > wake ? bed : bed + MINUTES_PER_DAY };
}

export function awakeMinutes(sleep: SleepSettings): number {
  const w = awakeWindow(sleep);
  return w.end - w.start;
}

/** True when a clock minute falls inside sleep mode. Handles windows that cross midnight. */
export function isQuietMinute(minute: number, sleep: SleepSettings): boolean {
  if (!sleep.enabled) return false;
  const wake = parseHHMM(sleep.wakeTime);
  const bed = parseHHMM(sleep.bedtime);
  if (wake === bed) return false;
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return bed > wake ? m >= bed || m < wake : m >= bed && m < wake;
}

export function isQuietAt(date: Date, sleep: SleepSettings): boolean {
  return isQuietMinute(minuteOfDay(date), sleep);
}

export function isDndActive(dnd: DndState, nowMs: number): boolean {
  return dnd.indefinite || (dnd.until !== null && dnd.until > nowMs);
}

/** End time for "pause until morning": the next wake-up time. */
export function nextWakeTime(now: Date, sleep: SleepSettings): Date {
  return nextOccurrence(now, parseHHMM(sleep.wakeTime));
}

export interface DailySlot {
  /** Minute of day, 0-1439. */
  minute: number;
  kind: SlotKind;
}

export interface SlotBuildResult {
  slots: DailySlot[];
  /** True when posture checks had to be thinned to fit the notification budget. */
  capped: boolean;
  postureIntervalUsed: number;
}

/** Absolute minute (relative to the wake day) for a clock time, or null if it's during sleep. */
function toWindowMinute(minute: number, window: AwakeWindow): number | null {
  const abs = minute >= window.start ? minute : minute + MINUTES_PER_DAY;
  return abs >= window.start && abs < window.end ? abs : null;
}

function intervalSeries(window: AwakeWindow, interval: number): number[] {
  const out: number[] = [];
  if (interval <= 0) return out;
  const last = window.end - BEDTIME_BUFFER_MINUTES;
  for (let t = window.start + interval; t <= last; t += interval) out.push(t);
  return out;
}

function computeSlots(
  window: AwakeWindow,
  reminders: ReminderSettings,
  postureInterval: number,
): DailySlot[] {
  const candidates: { abs: number; kind: SlotKind }[] = [];
  if (reminders.posture.enabled) {
    for (const abs of intervalSeries(window, postureInterval)) candidates.push({ abs, kind: 'posture' });
  }
  if (reminders.stretch.enabled) {
    for (const abs of intervalSeries(window, reminders.stretch.intervalMin)) {
      candidates.push({ abs, kind: 'stretch' });
    }
  }
  if (reminders.challenge.enabled) {
    for (const time of reminders.challenge.times.slice(0, MAX_CHALLENGE_TIMES)) {
      const abs = toWindowMinute(parseHHMM(time), window);
      if (abs !== null) candidates.push({ abs, kind: 'challenge' });
    }
  }

  // Bigger tasks claim their time first; anything too close to them is dropped.
  candidates.sort((a, b) => PRIORITY[b.kind] - PRIORITY[a.kind] || a.abs - b.abs);
  const accepted: { abs: number; kind: SlotKind }[] = [];
  for (const c of candidates) {
    if (accepted.every((a) => clockDistance(a.abs, c.abs) >= MIN_GAP_MINUTES)) accepted.push(c);
  }
  accepted.sort((a, b) => a.abs - b.abs);
  return accepted.map((a) => ({ minute: a.abs % MINUTES_PER_DAY, kind: a.kind }));
}

export function buildDailySlots(sleep: SleepSettings, reminders: ReminderSettings): SlotBuildResult {
  const window = awakeWindow(sleep);
  const requested = reminders.posture.intervalMin;
  let postureInterval = requested;
  let slots = computeSlots(window, reminders, postureInterval);
  while (slots.length > MAX_DAILY_SLOTS && reminders.posture.enabled && postureInterval < MINUTES_PER_DAY) {
    postureInterval += 15;
    slots = computeSlots(window, reminders, postureInterval);
  }
  if (slots.length > MAX_DAILY_SLOTS) slots = slots.slice(0, MAX_DAILY_SLOTS);
  return { slots, capped: postureInterval !== requested, postureIntervalUsed: postureInterval };
}

/** Nudges a one-off time away from repeating slots so two notifications don't stack up. */
export function findFreeMinute(target: number, occupied: number[], minGap = 8): number {
  const normalised = ((target % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  for (const offset of [0, -10, 10, -20, 20, -30, 30]) {
    const candidate = (normalised + offset + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    if (occupied.every((o) => clockDistance(o, candidate) >= minGap)) return candidate;
  }
  return normalised;
}

/** Minute of day for the morning kick-off. */
export function kickoffMinute(sleep: SleepSettings): number {
  return (parseHHMM(sleep.wakeTime) + KICKOFF_DELAY_MINUTES) % MINUTES_PER_DAY;
}

/**
 * Minute of day for the evening nudge: an hour before bed, but never later than
 * 11 pm so "finish today" still means today. Null when the awake window is too short.
 */
export function nudgeMinute(sleep: SleepSettings): number | null {
  const window = awakeWindow(sleep);
  const abs = Math.min(window.end - NUDGE_LEAD_MINUTES, 23 * 60);
  if (abs <= window.start + 60) return null;
  return abs % MINUTES_PER_DAY;
}

export type PlanKind = SlotKind | 'kickoff' | 'nudge' | 'snooze';

export type PlanTrigger =
  | { type: 'daily'; hour: number; minute: number }
  | { type: 'date'; at: number };

export interface PlannedItem {
  /** Stable identifier, also used as the OS notification identifier. */
  id: string;
  kind: PlanKind;
  trigger: PlanTrigger;
  /** What the reminder is about (for snoozes: the stream that was snoozed). */
  slotKind?: SlotKind;
  /** Clock minute of a repeating slot. */
  slotMinute?: number;
  /** Day a one-off belongs to. */
  forDateKey?: string;
  /** Exercise attached to a snooze. */
  exerciseId?: string;
}

export interface PlanInput {
  now: Date;
  sleep: SleepSettings;
  reminders: ReminderSettings;
  dnd: DndState;
  /** Whether today's goals are already met (skips tonight's nudge). */
  todayComplete: boolean;
  snoozes: Snooze[];
}

export interface Plan {
  items: PlannedItem[];
  capped: boolean;
  postureIntervalUsed: number;
}

export function nextFireTime(item: PlannedItem, now: Date): number {
  if (item.trigger.type === 'date') return item.trigger.at;
  return nextOccurrence(now, item.trigger.hour * 60 + item.trigger.minute).getTime();
}

export function planReminders(input: PlanInput): Plan {
  const { now, sleep, reminders, dnd } = input;
  const nowMs = now.getTime();

  if (dnd.indefinite) {
    return { items: [], capped: false, postureIntervalUsed: reminders.posture.intervalMin };
  }
  const dndUntil = dnd.until !== null && dnd.until > nowMs ? dnd.until : null;
  const blocked = (ms: number) => ms <= nowMs || (dndUntil !== null && ms < dndUntil);

  const { slots, capped, postureIntervalUsed } = buildDailySlots(sleep, reminders);
  const items: PlannedItem[] = [];

  for (const slot of slots) {
    const id = `${slot.kind}-${toHHMM(slot.minute).replace(':', '')}`;
    let occurrence = nextOccurrence(now, slot.minute);
    if (dndUntil !== null && occurrence.getTime() < dndUntil) {
      let guard = 0;
      while (occurrence.getTime() < dndUntil && guard++ < 400) {
        occurrence = atMinute(addDaysToKey(dateKey(occurrence), 1), slot.minute);
      }
      items.push({
        id,
        kind: slot.kind,
        slotKind: slot.kind,
        slotMinute: slot.minute,
        forDateKey: dateKey(occurrence),
        trigger: { type: 'date', at: occurrence.getTime() },
      });
    } else {
      items.push({
        id,
        kind: slot.kind,
        slotKind: slot.kind,
        slotMinute: slot.minute,
        trigger: { type: 'daily', hour: Math.floor(slot.minute / 60), minute: slot.minute % 60 },
      });
    }
  }

  const occupied = slots.map((s) => s.minute);
  const todayKey = dateKey(now);
  const oneOffs: PlannedItem[] = [];

  if (reminders.morningKickoff) {
    const minute = findFreeMinute(kickoffMinute(sleep), occupied);
    for (let d = 0; d < ONE_OFF_DAYS; d++) {
      const key = addDaysToKey(todayKey, d);
      const at = atMinute(key, minute);
      if (blocked(at.getTime()) || isQuietAt(at, sleep)) continue;
      oneOffs.push({ id: `kickoff-${key}`, kind: 'kickoff', forDateKey: key, trigger: { type: 'date', at: at.getTime() } });
    }
  }

  const nudgeAt = reminders.eveningNudge ? nudgeMinute(sleep) : null;
  if (nudgeAt !== null) {
    const minute = findFreeMinute(nudgeAt, occupied);
    for (let d = 0; d < ONE_OFF_DAYS; d++) {
      if (d === 0 && input.todayComplete) continue;
      const key = addDaysToKey(todayKey, d);
      const at = atMinute(key, minute);
      if (blocked(at.getTime()) || isQuietAt(at, sleep)) continue;
      oneOffs.push({ id: `nudge-${key}`, kind: 'nudge', forDateKey: key, trigger: { type: 'date', at: at.getTime() } });
    }
  }

  const snoozes = input.snoozes
    .filter((s) => !blocked(s.at) && !isQuietAt(new Date(s.at), sleep))
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_SNOOZES);
  for (const s of snoozes) {
    oneOffs.push({
      id: s.id,
      kind: 'snooze',
      slotKind: s.kind,
      exerciseId: s.exerciseId,
      forDateKey: dateKey(new Date(s.at)),
      trigger: { type: 'date', at: s.at },
    });
  }

  // Keep inside the OS budget: the soonest one-offs win.
  oneOffs.sort((a, b) => nextFireTime(a, now) - nextFireTime(b, now));
  const room = Math.max(0, MAX_TOTAL_SCHEDULED - items.length);
  items.push(...oneOffs.slice(0, room));

  items.sort((a, b) => nextFireTime(a, now) - nextFireTime(b, now));
  return { items, capped, postureIntervalUsed };
}

export function nextPlannedItem(plan: Plan, now: Date): { item: PlannedItem; at: number } | null {
  let best: { item: PlannedItem; at: number } | null = null;
  for (const item of plan.items) {
    const at = nextFireTime(item, now);
    if (at <= now.getTime()) continue;
    if (!best || at < best.at) best = { item, at };
  }
  return best;
}

export interface DayPreview {
  slots: DailySlot[];
  kickoff: number | null;
  nudge: number | null;
  window: AwakeWindow;
  capped: boolean;
  postureIntervalUsed: number;
  counts: Record<SlotKind, number>;
}

/** What a typical day of reminders looks like with these settings (for the Settings timeline). */
export function previewDay(sleep: SleepSettings, reminders: ReminderSettings): DayPreview {
  const { slots, capped, postureIntervalUsed } = buildDailySlots(sleep, reminders);
  const occupied = slots.map((s) => s.minute);
  const nudge = reminders.eveningNudge ? nudgeMinute(sleep) : null;
  const counts: Record<SlotKind, number> = { posture: 0, stretch: 0, challenge: 0 };
  for (const s of slots) counts[s.kind] += 1;
  return {
    slots,
    kickoff: reminders.morningKickoff ? findFreeMinute(kickoffMinute(sleep), occupied) : null,
    nudge: nudge === null ? null : findFreeMinute(nudge, occupied),
    window: awakeWindow(sleep),
    capped,
    postureIntervalUsed,
    counts,
  };
}
