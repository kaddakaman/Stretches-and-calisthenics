import * as Notifications from 'expo-notifications';
import { router, useRootNavigationState } from 'expo-router';
import { useEffect, useRef } from 'react';

import { getExercise } from '@/data/exercises';
import { formatClockFromDate } from '@/lib/time';
import { ACTIONS, dismissPresented, type NotificationData } from '@/services/notifications';
import { useAppStore } from '@/store/useAppStore';

function handle(response: Notifications.NotificationResponse) {
  const data = (response.notification.request.content.data ?? {}) as Partial<NotificationData>;
  const action = response.actionIdentifier;
  const store = useAppStore.getState();
  const kind = data.kind ?? 'posture';

  if (action === ACTIONS.done && kind === 'posture') {
    store.completeActivity({ category: 'posture', exerciseId: 'quick-reset' });
    void dismissPresented('posture');
    router.navigate('/');
    return;
  }

  if (action === ACTIONS.later && (kind === 'stretch' || kind === 'challenge')) {
    const at = store.addSnooze(kind, data.exerciseId);
    store.showToast(`Okay! I’ll remind you at ${formatClockFromDate(new Date(at))}.`);
    router.navigate('/');
    return;
  }

  if (data.exerciseId && getExercise(data.exerciseId)) {
    router.push({
      pathname: '/exercise/[id]',
      params: action === ACTIONS.start ? { id: data.exerciseId, autostart: '1' } : { id: data.exerciseId },
    });
    return;
  }

  if (kind === 'posture') {
    router.push('/posture');
    return;
  }
  router.navigate('/');
}

/** Routes notification taps and action buttons once navigation is ready. */
export function useNotificationResponses(ready: boolean) {
  const response = Notifications.useLastNotificationResponse();
  const navState = useRootNavigationState();
  const handled = useRef(new Set<string>());
  const navReady = !!navState?.key;

  useEffect(() => {
    if (!ready || !navReady || !response) return;
    const id = `${response.notification.request.identifier}|${response.notification.date}|${response.actionIdentifier}`;
    if (handled.current.has(id)) return;
    handled.current.add(id);
    // Let the first screen settle before navigating on a cold start.
    const t = setTimeout(() => {
      handle(response);
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
    }, 50);
    return () => clearTimeout(t);
  }, [ready, navReady, response]);
}
