/**
 * Turns the reminder plan (lib/schedule.ts) into real local notifications.
 * Local only: nothing is sent to a server, and it works in Expo Go.
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { categoryColors, colors } from '@/constants/theme';
import { formatDose, getExercise, STRETCHES } from '@/data/exercises';
import { CHALLENGE_TITLES, NUDGE_FUTURE, POSTURE_NOTIFICATIONS, STRETCH_OPENERS } from '@/data/messages';
import { remainingLine } from '@/lib/encouragement';
import { computeStreak, countsByDay, countsFor, goalsResolver } from '@/lib/progress';
import { pickSeeded } from '@/lib/random';
import type { PlannedItem } from '@/lib/schedule';
import { challengeIdForDay, suggestStretch } from '@/lib/suggest';
import { dateKey } from '@/lib/time';
import type { SlotKind } from '@/lib/types';

import { planFromState, type SyncSnapshot } from './plan';

export const notificationsSupported = Platform.OS === 'ios' || Platform.OS === 'android';
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Custom chime for notifications (needs a development / store build; Expo Go uses the default sound). */
const CUSTOM_SOUND = 'chime.wav';

const CHANNELS = { reminders: 'reminders-v1', checkins: 'checkins-v1' } as const;
const NOTIFICATION_CATEGORIES = { posture: 'posture-v1', exercise: 'exercise-v1' } as const;
export const ACTIONS = { done: 'done', start: 'start', later: 'later' } as const;

export type NotificationKind = SlotKind | 'kickoff' | 'nudge' | 'test';

export interface NotificationData {
  [key: string]: unknown;
  kind: NotificationKind;
  url: string;
  exerciseId?: string;
}

let configured = false;

export function configureNotifications(): void {
  if (!notificationsSupported || configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Android channels must exist before asking for permission on Android 13+. */
async function setupChannelsAndCategories(): Promise<void> {
  if (!notificationsSupported) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNELS.reminders, {
      name: 'Reminders',
      description: 'Posture checks, stretch breaks and daily challenges',
      importance: AndroidImportance.HIGH,
      sound: isExpoGo ? 'default' : CUSTOM_SOUND,
      vibrationPattern: [0, 120, 80, 120],
      enableVibrate: true,
      lightColor: colors.purple,
    });
    await Notifications.setNotificationChannelAsync(CHANNELS.checkins, {
      name: 'Check-ins',
      description: 'Morning kick-off and evening nudge',
      importance: AndroidImportance.DEFAULT,
      sound: isExpoGo ? 'default' : CUSTOM_SOUND,
      lightColor: colors.red,
    });
  }
  // Action buttons. They all open the app so the tap is handled reliably,
  // even if the app had been closed.
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.posture, [
    { identifier: ACTIONS.done, buttonTitle: 'Done ✓', options: { opensAppToForeground: true } },
    { identifier: ACTIONS.start, buttonTitle: 'Guide me', options: { opensAppToForeground: true } },
  ]);
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.exercise, [
    { identifier: ACTIONS.start, buttonTitle: 'Start', options: { opensAppToForeground: true } },
    { identifier: ACTIONS.later, buttonTitle: 'In 30 min', options: { opensAppToForeground: true } },
  ]);
}

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

function toPermissionState(status: Notifications.NotificationPermissionsStatus): PermissionState {
  if (status.granted) return 'granted';
  const ios = status.ios?.status;
  if (ios === IosAuthorizationStatus.PROVISIONAL || ios === IosAuthorizationStatus.EPHEMERAL) {
    return 'granted';
  }
  if (status.status === 'undetermined') return 'undetermined';
  return 'denied';
}

export async function getPermissionState(): Promise<PermissionState> {
  if (!notificationsSupported) return 'unsupported';
  try {
    return toPermissionState(await Notifications.getPermissionsAsync());
  } catch {
    return 'unsupported';
  }
}

export async function requestPermission(): Promise<PermissionState> {
  if (!notificationsSupported) return 'unsupported';
  try {
    await setupChannelsAndCategories();
    const status = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
    return toPermissionState(status);
  } catch {
    return 'denied';
  }
}

export function openSystemSettings(): void {
  Linking.openSettings().catch(() => {});
}

export { planFromState };

function exerciseContent(exerciseId: string | undefined, kind: SlotKind, seed: string) {
  const ex = getExercise(exerciseId);
  if (!ex) {
    return {
      title: kind === 'stretch' ? 'Stretch break' : 'Challenge time 💪',
      body: kind === 'stretch' ? 'Pick any stretch from the library and loosen up for a minute.' : 'Pick any calisthenics exercise and knock out a few reps.',
      data: { kind, url: kind === 'stretch' ? '/library' : '/' } as NotificationData,
    };
  }
  const opener = kind === 'stretch' ? pickSeeded(STRETCH_OPENERS, seed) : pickSeeded(CHALLENGE_TITLES, seed);
  return {
    title: kind === 'stretch' ? `${opener}: ${ex.name}` : opener,
    body:
      kind === 'stretch'
        ? `${formatDose(ex.dose)} · ${ex.summary}`
        : `${ex.name}: ${formatDose(ex.dose)}. Tap Start when you’re ready, then Done when you’ve finished.`,
    data: { kind, url: `/exercise/${ex.id}`, exerciseId: ex.id } as NotificationData,
  };
}

/** Builds the notification request (content + trigger) for one planned item. */
function buildRequest(item: PlannedItem, state: SyncSnapshot, now: Date): Notifications.NotificationRequestInput {
  const todayKey = dateKey(now);
  const seed = `${todayKey}-${item.id}`;
  const forKey = item.forDateKey ?? todayKey;
  const pool = state.settings.challengePool;
  const goals = state.settings.goals;
  let title: string;
  let body: string;
  let data: NotificationData;
  let categoryIdentifier: string | undefined;
  let channelId: string = CHANNELS.reminders;

  const slotKind: SlotKind | undefined = item.kind === 'snooze' ? item.slotKind : (item.slotKind as SlotKind | undefined);

  if (item.kind === 'kickoff') {
    const challenge = getExercise(challengeIdForDay(pool, forKey, state.challengeOverrides));
    title = challenge ? `Morning! Today’s challenge: ${challenge.name}` : 'Good morning! 🌅';
    body = `Plus ${goals.posture} posture check${goals.posture === 1 ? '' : 's'} and ${goals.stretch} stretch${goals.stretch === 1 ? '' : 'es'}. Small moves, big streak 🔥`;
    data = { kind: 'kickoff', url: '/' };
    channelId = CHANNELS.checkins;
  } else if (item.kind === 'nudge') {
    channelId = CHANNELS.checkins;
    data = { kind: 'nudge', url: '/' };
    if (forKey === todayKey) {
      const byDay = countsByDay(state.logs, state.archive);
      const resolver = goalsResolver(state.dayGoals, goals);
      const streak = computeStreak(byDay, todayKey, resolver).current;
      const left = remainingLine(countsFor(byDay, todayKey), resolver(todayKey)) ?? 'Just a little left.';
      title = 'Still time to finish today';
      body = streak > 0 ? `${left} Keep your ${streak}-day streak alive 💜` : `${left} A few minutes and today’s complete 💜`;
    } else {
      title = NUDGE_FUTURE.title;
      body = NUDGE_FUTURE.body;
    }
  } else if (slotKind === 'posture') {
    const copy = pickSeeded(POSTURE_NOTIFICATIONS, seed);
    title = item.kind === 'snooze' ? `As promised: ${copy.title}` : copy.title;
    body = copy.body;
    data = { kind: 'posture', url: '/posture' };
    categoryIdentifier = NOTIFICATION_CATEGORIES.posture;
  } else if (slotKind === 'stretch') {
    const exerciseId =
      item.exerciseId ?? suggestStretch(STRETCHES, todayKey, item.slotMinute ?? now.getHours() * 60, item.id).id;
    const content = exerciseContent(exerciseId, 'stretch', seed);
    ({ title, body, data } = content);
    if (item.kind === 'snooze') title = `As promised: ${title}`;
    categoryIdentifier = NOTIFICATION_CATEGORIES.exercise;
  } else {
    const exerciseId = item.exerciseId ?? challengeIdForDay(pool, forKey, state.challengeOverrides);
    const content = exerciseContent(exerciseId, 'challenge', seed);
    ({ title, body, data } = content);
    if (item.kind === 'snooze') title = `As promised: ${title}`;
    categoryIdentifier = NOTIFICATION_CATEGORIES.exercise;
  }

  const accent =
    slotKind === 'posture' ? categoryColors.posture : slotKind === 'stretch' ? categoryColors.stretch : categoryColors.calisthenics;

  const content: Notifications.NotificationContentInput = {
    title,
    body,
    data,
    sound: isExpoGo ? 'default' : CUSTOM_SOUND,
    color: accent,
    ...(categoryIdentifier ? { categoryIdentifier } : {}),
  };

  const trigger: Notifications.NotificationTriggerInput =
    item.trigger.type === 'daily'
      ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: item.trigger.hour, minute: item.trigger.minute, channelId }
      : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.trigger.at, channelId };

  return { identifier: item.id, content, trigger };
}

let lastSignature: string | null = null;
let queue: Promise<unknown> = Promise.resolve();

export interface SyncResult {
  status: 'scheduled' | 'unchanged' | 'no-permission' | 'unsupported' | 'error';
  count: number;
  error?: string;
}

async function doSync(state: SyncSnapshot): Promise<SyncResult> {
  if (!notificationsSupported) return { status: 'unsupported', count: 0 };
  try {
    const permission = await getPermissionState();
    if (permission !== 'granted') {
      lastSignature = null;
      return { status: 'no-permission', count: 0 };
    }
    const now = new Date();
    const plan = planFromState(state, now);
    const requests = plan.items.map((item) => buildRequest(item, state, now));
    const signature = JSON.stringify(requests.map((r) => [r.identifier, r.trigger, r.content.title, r.content.body]));
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    if (signature === lastSignature && existing.length === requests.length) {
      return { status: 'unchanged', count: existing.length };
    }
    await setupChannelsAndCategories();
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const request of requests) {
      await Notifications.scheduleNotificationAsync(request);
    }
    lastSignature = signature;
    return { status: 'scheduled', count: requests.length };
  } catch (e) {
    lastSignature = null;
    return { status: 'error', count: 0, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Re-plans and reschedules everything. Calls are queued so two syncs never interleave. */
export function syncNotifications(state: SyncSnapshot): Promise<SyncResult> {
  const run = queue.then(() => doSync(state));
  queue = run.catch(() => undefined);
  return run;
}

export async function sendTestNotification(): Promise<boolean> {
  if (!notificationsSupported) return false;
  if ((await getPermissionState()) !== 'granted') return false;
  await setupChannelsAndCategories();
  const copy = POSTURE_NOTIFICATIONS[0];
  await Notifications.scheduleNotificationAsync({
    content: {
      title: copy.title,
      body: copy.body,
      data: { kind: 'posture', url: '/posture' } satisfies NotificationData,
      sound: isExpoGo ? 'default' : CUSTOM_SOUND,
      categoryIdentifier: NOTIFICATION_CATEGORIES.posture,
      color: categoryColors.posture,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNELS.reminders },
  });
  return true;
}

/** Clears delivered notifications of one kind, e.g. old posture pings once a check is done. */
export async function dismissPresented(kind: NotificationKind): Promise<void> {
  if (!notificationsSupported) return;
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    for (const n of presented) {
      const data = n.request.content.data as Partial<NotificationData> | undefined;
      if (data?.kind === kind) await Notifications.dismissNotificationAsync(n.request.identifier);
    }
  } catch {
    // Not critical.
  }
}
