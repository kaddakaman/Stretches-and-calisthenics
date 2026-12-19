import { describe, expect, it } from '@jest/globals';

import {
  awakeWindow,
  buildDailySlots,
  findFreeMinute,
  isDndActive,
  isQuietAt,
  isQuietMinute,
  MAX_DAILY_SLOTS,
  MAX_TOTAL_SCHEDULED,
  MIN_GAP_MINUTES,
  nextPlannedItem,
  nextWakeTime,
  nudgeMinute,
  planReminders,
  previewDay,
} from '../schedule';
import { clockDistance, dateKey, parseHHMM } from '../time';
import type { ReminderSettings, SleepSettings } from '../types';

const sleep: SleepSettings = { enabled: true, bedtime: '22:00', wakeTime: '07:00' };

const reminders = (overrides: Partial<ReminderSettings> = {}): ReminderSettings => ({
  posture: { enabled: true, intervalMin: 60 },
  stretch: { enabled: true, intervalMin: 120 },
  challenge: { enabled: true, times: ['12:30'] },
  morningKickoff: true,
  eveningNudge: true,
  ...overrides,
});

const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi, 0, 0);
const noDnd = { until: null, indefinite: false };

describe('sleep mode', () => {
  it('treats overnight windows as quiet', () => {
    expect(isQuietMinute(parseHHMM('23:30'), sleep)).toBe(true);
    expect(isQuietMinute(parseHHMM('03:00'), sleep)).toBe(true);
    expect(isQuietMinute(parseHHMM('06:59'), sleep)).toBe(true);
    expect(isQuietMinute(parseHHMM('07:00'), sleep)).toBe(false);
    expect(isQuietMinute(parseHHMM('21:59'), sleep)).toBe(false);
    expect(isQuietMinute(parseHHMM('22:00'), sleep)).toBe(true);
  });

  it('handles a bedtime after midnight', () => {
    const late: SleepSettings = { enabled: true, bedtime: '01:00', wakeTime: '09:00' };
    expect(isQuietMinute(parseHHMM('00:30'), late)).toBe(false);
    expect(isQuietMinute(parseHHMM('01:00'), late)).toBe(true);
    expect(isQuietMinute(parseHHMM('08:59'), late)).toBe(true);
    expect(awakeWindow(late)).toEqual({ start: 540, end: 1500 });
  });

  it('handles night-shift sleep during the day', () => {
    const shift: SleepSettings = { enabled: true, bedtime: '08:00', wakeTime: '16:00' };
    expect(isQuietMinute(parseHHMM('12:00'), shift)).toBe(true);
    expect(isQuietMinute(parseHHMM('02:00'), shift)).toBe(false);
  });

  it('is never quiet when sleep mode is off', () => {
    expect(isQuietMinute(parseHHMM('03:00'), { ...sleep, enabled: false })).toBe(false);
  });

  it('finds the next wake-up time', () => {
    expect(nextWakeTime(at(2026, 12, 19, 23), sleep)).toEqual(at(2026, 12, 20, 7));
    expect(nextWakeTime(at(2026, 12, 19, 5), sleep)).toEqual(at(2026, 12, 19, 7));
  });
});

describe('daily slots', () => {
  it('never schedules repeating reminders during sleep', () => {
    const { slots } = buildDailySlots(sleep, reminders({ posture: { enabled: true, intervalMin: 30 } }));
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) expect(isQuietMinute(s.minute, sleep)).toBe(false);
  });

  it('starts one interval after waking and stops before bed', () => {
    const { slots } = buildDailySlots(sleep, reminders({ stretch: { enabled: false, intervalMin: 120 }, challenge: { enabled: false, times: [] } }));
    expect(slots[0]).toEqual({ minute: parseHHMM('08:00'), kind: 'posture' });
    expect(slots[slots.length - 1].minute).toBe(parseHHMM('21:00'));
  });

  it('merges reminders that land close together, keeping the bigger task', () => {
    const { slots } = buildDailySlots(sleep, reminders());
    // 9:00 is both a posture and a stretch time: the stretch wins.
    expect(slots.find((s) => s.minute === parseHHMM('09:00'))?.kind).toBe('stretch');
    // 12:30 challenge pushes out the 12:30 posture check... (12:00 and 13:00 are 30 min away, so they stay)
    expect(slots.find((s) => s.minute === parseHHMM('12:30'))?.kind).toBe('challenge');
    for (let i = 1; i < slots.length; i++) {
      expect(clockDistance(slots[i].minute, slots[i - 1].minute)).toBeGreaterThanOrEqual(MIN_GAP_MINUTES);
    }
  });

  it('drops a challenge time that falls during sleep', () => {
    const { slots } = buildDailySlots(sleep, reminders({ challenge: { enabled: true, times: ['23:30', '17:30'] } }));
    const challenges = slots.filter((s) => s.kind === 'challenge');
    expect(challenges).toEqual([{ minute: parseHHMM('17:30'), kind: 'challenge' }]);
  });

  it('thins posture checks to stay inside the notification budget', () => {
    const result = buildDailySlots({ ...sleep, enabled: false }, reminders({ posture: { enabled: true, intervalMin: 30 } }));
    expect(result.slots.length).toBeLessThanOrEqual(MAX_DAILY_SLOTS);
    expect(result.capped).toBe(true);
    expect(result.postureIntervalUsed).toBeGreaterThan(30);
  });

  it('keeps slots across midnight for late sleepers', () => {
    const late: SleepSettings = { enabled: true, bedtime: '01:30', wakeTime: '09:00' };
    const { slots } = buildDailySlots(late, reminders({ stretch: { enabled: false, intervalMin: 60 }, challenge: { enabled: false, times: [] } }));
    expect(slots.map((s) => s.minute)).toContain(parseHHMM('00:00'));
    for (const s of slots) expect(isQuietMinute(s.minute, late)).toBe(false);
  });
});

describe('planReminders', () => {
  it('uses daily repeating triggers plus a week of one-offs', () => {
    const now = at(2026, 12, 19, 10, 5);
    const plan = planReminders({ now, sleep, reminders: reminders(), dnd: noDnd, todayComplete: false, snoozes: [] });
    const daily = plan.items.filter((i) => i.trigger.type === 'daily');
    const kickoffs = plan.items.filter((i) => i.kind === 'kickoff');
    const nudges = plan.items.filter((i) => i.kind === 'nudge');
    expect(daily.length).toBe(buildDailySlots(sleep, reminders()).slots.length);
    expect(kickoffs.length).toBe(6); // today's 7:15 kick-off has already passed
    expect(nudges.length).toBe(7);
    expect(plan.items.length).toBeLessThanOrEqual(MAX_TOTAL_SCHEDULED);
    // Every item fires after now, never during sleep.
    for (const item of plan.items) {
      if (item.trigger.type === 'date') {
        expect(item.trigger.at).toBeGreaterThan(now.getTime());
        expect(isQuietAt(new Date(item.trigger.at), sleep)).toBe(false);
      }
    }
  });

  it('skips tonight’s nudge once the day is complete', () => {
    const now = at(2026, 12, 19, 10);
    const plan = planReminders({ now, sleep, reminders: reminders(), dnd: noDnd, todayComplete: true, snoozes: [] });
    expect(plan.items.find((i) => i.id === `nudge-${dateKey(now)}`)).toBeUndefined();
    expect(plan.items.find((i) => i.id === 'nudge-2026-12-20')).toBeDefined();
  });

  it('schedules nothing while paused indefinitely', () => {
    const plan = planReminders({
      now: at(2026, 12, 19, 10),
      sleep,
      reminders: reminders(),
      dnd: { until: null, indefinite: true },
      todayComplete: false,
      snoozes: [],
    });
    expect(plan.items).toHaveLength(0);
  });

  it('moves reminders that fall inside Do Not Disturb to after it ends', () => {
    const now = at(2026, 12, 19, 10, 0);
    const until = at(2026, 12, 19, 12, 0).getTime();
    const plan = planReminders({ now, sleep, reminders: reminders(), dnd: { until, indefinite: false }, todayComplete: false, snoozes: [] });

    // Nothing fires during the pause.
    for (const item of plan.items) {
      const next = item.trigger.type === 'date' ? item.trigger.at : null;
      if (next !== null) expect(next >= until).toBe(true);
    }
    // The 11:00 slot becomes a one-off tomorrow at 11:00 instead of a daily trigger.
    const eleven = plan.items.find((i) => i.slotMinute === parseHHMM('11:00'));
    expect(eleven?.trigger).toEqual({ type: 'date', at: at(2026, 12, 20, 11).getTime() });
    // A slot after the pause keeps repeating daily.
    const fourteen = plan.items.find((i) => i.slotMinute === parseHHMM('14:00'));
    expect(fourteen?.trigger.type).toBe('daily');
  });

  it('keeps snoozes and drops ones that land in sleep', () => {
    const now = at(2026, 12, 19, 21, 0);
    const plan = planReminders({
      now,
      sleep,
      reminders: reminders(),
      dnd: noDnd,
      todayComplete: false,
      snoozes: [
        { id: 'snooze-a', at: at(2026, 12, 19, 21, 30).getTime(), kind: 'challenge', exerciseId: 'squat' },
        { id: 'snooze-b', at: at(2026, 12, 19, 22, 30).getTime(), kind: 'stretch' },
        { id: 'snooze-old', at: at(2026, 12, 19, 20, 30).getTime(), kind: 'posture' },
      ],
    });
    const snoozes = plan.items.filter((i) => i.kind === 'snooze');
    expect(snoozes.map((s) => s.id)).toEqual(['snooze-a']);
    expect(snoozes[0].exerciseId).toBe('squat');
  });

  it('reports the next reminder', () => {
    const now = at(2026, 12, 19, 10, 5);
    const plan = planReminders({ now, sleep, reminders: reminders(), dnd: noDnd, todayComplete: false, snoozes: [] });
    const next = nextPlannedItem(plan, now);
    expect(next?.at).toBe(at(2026, 12, 19, 11, 0).getTime());
  });
});

describe('helpers', () => {
  it('nudges one-offs away from repeating slots', () => {
    expect(findFreeMinute(600, [600])).toBe(590);
    expect(findFreeMinute(600, [600, 590])).toBe(610);
    expect(findFreeMinute(600, [])).toBe(600);
  });

  it('puts the evening nudge an hour before bed, never after 11pm', () => {
    expect(nudgeMinute(sleep)).toBe(parseHHMM('21:00'));
    expect(nudgeMinute({ enabled: true, bedtime: '01:00', wakeTime: '08:00' })).toBe(parseHHMM('23:00'));
  });

  it('knows when DND is active', () => {
    expect(isDndActive({ until: 2000, indefinite: false }, 1000)).toBe(true);
    expect(isDndActive({ until: 500, indefinite: false }, 1000)).toBe(false);
    expect(isDndActive({ until: null, indefinite: true }, 1000)).toBe(true);
  });

  it('previews a day of reminders', () => {
    const preview = previewDay(sleep, reminders());
    expect(preview.counts.challenge).toBe(1);
    expect(preview.counts.posture + preview.counts.stretch + preview.counts.challenge).toBe(preview.slots.length);
    expect(preview.kickoff).toBe(parseHHMM('07:15'));
  });
});
