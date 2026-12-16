/**
 * BackButton — the one back control for every pushed screen (navigation contract rule 4,
 * docs/design-system.md §10). Came from a screen in this tab → real history Back (it keeps its
 * spot and filters). Came from another tab (tab memory reopened this screen) or from a link →
 * up inside the tab: `fallbackHref` (default: the tab's first screen in its last view), at its
 * kept spot, replacing this entry so a swipe back doesn't loop. Never out of the app. 44×44.
 */

'use client';

import { usePathname, useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { arrivals, backAction, currentUrl } from '@/lib/navigation/back';
import { markReturn } from '@/lib/navigation/place';
import { tabForPath, tabMemory } from '@/lib/navigation/tabs';

export default function BackButton({ fallbackHref }: { fallbackHref?: string }) {
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const back = () => {
    const here = currentUrl();
    if (backAction(arrivals.cameFrom(here), here) === 'back') {
      router.back();
      return;
    }
    const up = fallbackHref ?? tabMemory.root(tabForPath(pathname));
    markReturn(up);
    router.replace(up, { scroll: false }); // usePlace puts the spot back before paint
  };
  return (
    <button
      type="button"
      onClick={back}
      aria-label="Back"
      className="flex h-11 w-11 flex-none items-center justify-center touch-optimized active:opacity-60"
      style={{ color: 'var(--text)' }}
    >
      <ChevronLeft size={22} strokeWidth={2.2} aria-hidden />
    </button>
  );
}
