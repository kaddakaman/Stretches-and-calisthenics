/**
 * Small, dependency-free date helpers. Everything works in the device's local
 * time zone, because "today", "bedtime" and "streaks" are all local concepts.
 */

export const MINUTES_PER_DAY = 24 * 60;
const MS_PER_DAY = 86_400_000;

/** "07:30" -> 450 (minutes after midnight). Invalid input falls back to 0. */
export function parseHHMM(value: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return 0;
  const hours = Math.min(23, Number(match[1]));
  const minutes = Math.min(59, Number(match[2]));
  return hours * 60 + minutes;
}

/** 450 -> "07:30". Wraps values outside one day. */
export function toHHMM(minuteOfDay: number): string {
  const m = ((Math.round(minuteOfDay) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(m / 60);
  return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** 450 -> "7:30 am", 1350 -> "10:30 pm". */
export function formatClock(minuteOfDay: number): string {
  const m = ((Math.round(minuteOfDay) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h24 = Math.floor(m / 60);
  const mins = m % 60;
  const suffix = h24 < 12 ? 'am' : 'pm';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

export function formatClockFromDate(date: Date): string {
  return formatClock(minuteOfDay(date));
}

/** Local calendar day as "YYYY-MM-DD". */
export function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "YYYY-MM-DD" -> local midnight of that day. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDaysToKey(key: string, days: number): string {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

/** Days since 1970-01-01 for a date key. DST-proof because it uses UTC maths. */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, (m ?? 1) - 1, d ?? 1) / MS_PER_DAY);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

export function minuteOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/**
 * The local Date for `minute` minutes after midnight on `key`'s day. Minutes past
 * 1440 roll into the next day, and `setHours` keeps this correct across DST changes.
 */
export function atMinute(key: string, minute: number): Date {
  const date = fromDateKey(key);
  date.setHours(0, minute, 0, 0);
  return date;
}

/** The next time the clock reads `minute` strictly after `now`. */
export function nextOccurrence(now: Date, minute: number): Date {
  const today = dateKey(now);
  const candidate = atMinute(today, minute);
  if (candidate.getTime() > now.getTime()) return candidate;
  return atMinute(addDaysToKey(today, 1), minute);
}

/** Smallest circular distance in minutes between two clock times. */
export function clockDistance(a: number, b: number): number {
  const diff = Math.abs((((a - b) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY);
  return Math.min(diff, MINUTES_PER_DAY - diff);
}

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function weekdayShort(key: string): string {
  return WEEKDAYS_SHORT[fromDateKey(key).getDay()];
}

export function weekdayLong(key: string): string {
  return WEEKDAYS_LONG[fromDateKey(key).getDay()];
}

export function monthShort(monthIndex: number): string {
  return MONTHS_SHORT[monthIndex] ?? '';
}

export function monthLong(monthIndex: number): string {
  return MONTHS_LONG[monthIndex] ?? '';
}

/** "Saturday 19 December" */
export function formatLongDate(key: string): string {
  const d = fromDateKey(key);
  return `${WEEKDAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
}

/** "19 Dec" */
export function formatShortDate(key: string): string {
  const d = fromDateKey(key);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** 75 -> "1:15", 9 -> "0:09" */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

/** 4500 -> "1 h 15 min", 600 -> "10 min" */
export function formatTimeSpent(totalSeconds: number): string {
  const minutes = Math.max(0, Math.round(totalSeconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** 90 -> "1.5 h", 45 -> "45 min", 120 -> "2 h" */
export function formatInterval(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}

export function greetingFor(date: Date): string {
  const h = date.getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
