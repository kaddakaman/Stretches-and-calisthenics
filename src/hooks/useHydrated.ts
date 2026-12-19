import { useSyncExternalStore } from 'react';

import { useAppStore } from '@/store/useAppStore';

const subscribe = (onChange: () => void) => useAppStore.persist.onFinishHydration(onChange);
const getSnapshot = () => useAppStore.persist.hasHydrated();

/** True once the saved state has been loaded from storage. */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
