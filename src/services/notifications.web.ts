/**
 * Web stand-in for notifications.ts. Browsers get no scheduled reminders, and
 * importing expo-notifications on web has side effects, so the web bundle uses
 * this instead. The check at the bottom keeps it in step with the native module.
 */
import type * as Native from './notifications';
import { planFromState } from './plan';

export type { NotificationData, NotificationKind, PermissionState, SyncResult } from './notifications';
export { planFromState };

export const notificationsSupported = false;
export const ACTIONS = { done: 'done', start: 'start', later: 'later' } as const;

export function configureNotifications(): void {}

export async function getPermissionState(): Promise<Native.PermissionState> {
  return 'unsupported';
}

export async function requestPermission(): Promise<Native.PermissionState> {
  return 'unsupported';
}

export function openSystemSettings(): void {}

export async function syncNotifications(): Promise<Native.SyncResult> {
  return { status: 'unsupported', count: 0 };
}

export async function sendTestNotification(): Promise<boolean> {
  return false;
}

export async function dismissPresented(): Promise<void> {}

// Fails to type-check if this file stops matching the native module's exports.
const sameShape: typeof Native = {
  notificationsSupported,
  ACTIONS,
  configureNotifications,
  getPermissionState,
  requestPermission,
  openSystemSettings,
  planFromState,
  syncNotifications,
  sendTestNotification,
  dismissPresented,
};
void sameShape;
