import { useCallback, useState } from 'react';
import type { UseWatchFloatingReturn } from '../types';

const WATCH_PLAYER_FLOATING_KEY = 'watch_player_floating';

function readFloatingPreference(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    return localStorage.getItem(WATCH_PLAYER_FLOATING_KEY) !== 'false';
  } catch {
    return true;
  }
}

function writeFloatingPreference(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        WATCH_PLAYER_FLOATING_KEY,
        enabled ? 'true' : 'false'
      );
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Persists the user's corner PiP mini-player preference in localStorage
 * (`watch_player_floating`, defaulting to `true`).
 */
export function useWatchFloating(): UseWatchFloatingReturn {
  const [isFloatingEnabled, setIsFloatingEnabled] = useState<boolean>(
    readFloatingPreference
  );

  const toggleFloating = useCallback(() => {
    setIsFloatingEnabled((prev) => {
      const next = !prev;
      writeFloatingPreference(next);
      return next;
    });
  }, []);

  const disableFloating = useCallback(() => {
    writeFloatingPreference(false);
    setIsFloatingEnabled(false);
  }, []);

  return {
    isFloatingEnabled,
    toggleFloating,
    disableFloating,
  };
}
