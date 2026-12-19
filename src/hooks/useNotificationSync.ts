import { useEffect } from 'react';
import { AppState } from 'react-native';

import { notificationsSupported, syncNotifications } from '@/services/notifications';
import { useAppStore, type AppState as StoreState } from '@/store/useAppStore';

/** Store slices that change what (or when) reminders should fire. */
function relevantChanged(a: StoreState, b: StoreState): boolean {
  return (
    a.settings !== b.settings ||
    a.logs !== b.logs ||
    a.dnd !== b.dnd ||
    a.snoozes !== b.snoozes ||
    a.challengeOverrides !== b.challengeOverrides ||
    a.dayGoals !== b.dayGoals ||
    a.hasOnboarded !== b.hasOnboarded
  );
}

/**
 * Keeps the OS notification schedule in step with the app: on launch, when the
 * app returns to the foreground, every 15 minutes while open, and whenever
 * settings or progress change (debounced).
 */
export function useNotificationSync(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const run = () => {
      const s = useAppStore.getState();
      const now = Date.now();
      s.pruneSnoozes(now);
      if (s.dnd.until !== null && s.dnd.until <= now) s.setDnd({ until: null, indefinite: false });
      if (!notificationsSupported || !useAppStore.getState().hasOnboarded) return;
      void syncNotifications(useAppStore.getState()).then((result) => {
        if (__DEV__ && result.status !== 'unchanged') console.log('[reminders]', result);
      });
    };

    const schedule = (delay = 700) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, delay);
    };

    schedule(250);
    const unsubscribe = useAppStore.subscribe((state, prev) => {
      if (relevantChanged(state, prev)) schedule();
    });
    const appState = AppState.addEventListener('change', (status) => {
      if (status === 'active') schedule(300);
    });
    const interval = setInterval(() => schedule(0), 15 * 60_000);

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
      appState.remove();
      clearInterval(interval);
    };
  }, [ready]);
}
