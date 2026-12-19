/** Picks today's challenge and time-appropriate stretch suggestions. */
import type { BodyArea, Exercise } from '../data/types';
import { hashString, pickSeeded } from './random';
import { dayNumber } from './time';

/**
 * Today's challenge: a manual pick for the day wins, otherwise the pool rotates
 * one exercise per day so you cycle through everything you chose.
 */
export function challengeIdForDay(pool: string[], key: string, overrides: Record<string, string>): string | undefined {
  if (overrides[key]) return overrides[key];
  if (pool.length === 0) return undefined;
  return pool[((dayNumber(key) % pool.length) + pool.length) % pool.length];
}

const TIME_FOCUS: { until: number; areas: BodyArea[] }[] = [
  { until: 11 * 60, areas: ['neck', 'shoulders', 'upperBack', 'calves'] }, // morning stiffness
  { until: 15 * 60, areas: ['chest', 'upperBack', 'wrists', 'hips', 'neck'] }, // desk hours
  { until: 19 * 60, areas: ['hips', 'hamstrings', 'quads', 'lowerBack', 'shoulders'] }, // after sitting all day
  { until: 24 * 60, areas: ['lowerBack', 'glutes', 'hips', 'hamstrings'] }, // wind down
];

export function focusAreasFor(minuteOfDay: number): BodyArea[] {
  return (TIME_FOCUS.find((f) => minuteOfDay < f.until) ?? TIME_FOCUS[TIME_FOCUS.length - 1]).areas;
}

/** A stretch that suits the time of day. Same inputs, same answer. */
export function suggestStretch(
  stretches: Exercise[],
  key: string,
  minuteOfDay: number,
  salt: string | number = '',
  excludeIds: string[] = [],
): Exercise {
  const areas = focusAreasFor(minuteOfDay);
  const fits = stretches.filter((s) => s.targets.some((t) => areas.includes(t)) && !excludeIds.includes(s.id));
  const pool = fits.length > 0 ? fits : stretches.filter((s) => !excludeIds.includes(s.id));
  return pickSeeded(pool.length > 0 ? pool : stretches, `${key}|${Math.floor(minuteOfDay / 60)}|${salt}`);
}

/** Stable "random" index for a key, used to vary copy between slots. */
export function slotIndex(seed: string, length: number): number {
  return length > 0 ? hashString(seed) % length : 0;
}
