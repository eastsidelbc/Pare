/**
 * A short-lived notice for <StatusToast>: `show(text)` puts it up, it clears itself after `ms`
 * (2.2 s by default). Showing it again restarts the timer, so a second tap keeps it up.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';

export const NOTICE_MS = 2200;

export function useTimedNotice(ms: number = NOTICE_MS): [string | null, (text: string) => void] {
  const [notice, setNotice] = useState<{ text: string } | null>(null); // a new object per show → the timer restarts

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), ms);
    return () => clearTimeout(t);
  }, [notice, ms]);

  const show = useCallback((text: string) => setNotice({ text }), []);

  return [notice?.text ?? null, show];
}
