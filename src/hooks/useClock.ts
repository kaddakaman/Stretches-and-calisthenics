import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * The current time as React state, refreshed on an interval and whenever the
 * app returns to the foreground. Always derive "now" from this rather than
 * calling Date.now() during render, so components update when the day rolls over.
 */
export function useClock(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, intervalMs);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [intervalMs]);
  return now;
}
