import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import {
  getPermissionState,
  openSystemSettings,
  requestPermission,
  type PermissionState,
} from '@/services/notifications';

/** Notification permission, refreshed when the app comes back from Settings. */
export function usePermission() {
  const [state, setState] = useState<PermissionState | 'loading'>('loading');

  const refresh = useCallback(() => {
    void getPermissionState().then(setState);
  }, []);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const ask = useCallback(async () => {
    if (state === 'denied') {
      openSystemSettings();
      return 'denied' as const;
    }
    const next = await requestPermission();
    setState(next);
    return next;
  }, [state]);

  return { permission: state, ask, refresh };
}
