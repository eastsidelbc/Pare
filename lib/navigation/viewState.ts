/**
 * View state per screen for the session (navigation contract rule 6, docs/design-system.md §10):
 * toggles, filters and sub-tabs that aren't worth a URL (Standings' view, later Leaders' fantasy
 * mode and My Team's position filter) survive leaving the screen and coming back, in memory only.
 * A reload starts fresh. Shareable state goes in the URL instead (Leans' view and side).
 */

'use client';

import { useCallback, useState } from 'react';

/** Session memory: one value per key (a reload empties it). */
export function createViewMemory() {
  const values = new Map<string, unknown>();
  return {
    read<T>(key: string, fallback: T): T {
      return values.has(key) ? (values.get(key) as T) : fallback;
    },
    write<T>(key: string, value: T): void {
      values.set(key, value);
    },
  };
}

const memory = createViewMemory();

/**
 * `useState` that the screen gets back when it mounts again this session. `key` names the screen
 * + control (e.g. 'standings:view'). Server render and hydration use `initial` (memory is empty
 * on a fresh load), so there is no mismatch.
 */
export function useViewState<T>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => memory.read(key, initial));
  const set = useCallback(
    (next: T) => {
      memory.write(key, next);
      setValue(next);
    },
    [key],
  );
  return [value, set];
}
