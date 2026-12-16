/**
 * Home's neighbor weeks, loaded ahead (AUDIT C6, plan phase 1b): a small in-memory cache of
 * week data that is NOT on screen yet. `ScheduleProvider` fills it in the background for the
 * weeks just past each end of the loaded window, so a fast scroll that reaches an end finds the
 * next week's data ready: the section renders real cards at once instead of skeletons.
 *
 *   prefetch(w)   start loading week w in the background (no-op if loading / loaded / out of range)
 *   take(w)       the loaded data (+ when it was fetched) and drop it from the cache; null if not in
 *   load(w)       the data, reusing an in-flight prefetch; drops it from the cache
 *
 * A failed or empty fetch is dropped, so the next trigger tries again (an ESPN hiccup must not
 * stick an empty week into the session). Data taken here is stamped with its own fetch time, so
 * the provider's 5-minute stale refresh still applies to it.
 */

export interface CachedWeek<T> {
  matchups: T[];
  /** When it was fetched (ms). */
  at: number;
}

interface Slot<T> {
  promise: Promise<CachedWeek<T>>;
  done: CachedWeek<T> | null;
}

export function createWeekCache<T>(
  fetchWeek: (week: number) => Promise<T[]>,
  opts: { min: number; max: number; now?: () => number },
) {
  const now = opts.now ?? Date.now;
  const slots = new Map<number, Slot<T>>();

  const start = (w: number): Slot<T> => {
    const slot: Slot<T> = {
      promise: fetchWeek(w).then((matchups) => {
        if (matchups.length === 0) throw new Error('empty week');
        const week = { matchups, at: now() };
        slot.done = week;
        return week;
      }),
      done: null,
    };
    // A failed prefetch leaves no trace (and no unhandled rejection); `load` callers see the error.
    slot.promise.catch(() => {
      if (slots.get(w) === slot) slots.delete(w);
    });
    slots.set(w, slot);
    return slot;
  };

  return {
    prefetch(w: number): void {
      if (w < opts.min || w > opts.max || slots.has(w)) return;
      start(w);
    },
    take(w: number): CachedWeek<T> | null {
      const done = slots.get(w)?.done ?? null;
      if (done) slots.delete(w);
      return done;
    },
    load(w: number): Promise<CachedWeek<T>> {
      const slot = slots.get(w) ?? start(w);
      slots.delete(w);
      return slot.promise;
    },
    /** For tests / debugging: weeks held or loading. */
    held(): number[] {
      return [...slots.keys()].sort((a, b) => a - b);
    },
  };
}
