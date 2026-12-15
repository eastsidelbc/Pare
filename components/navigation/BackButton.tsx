/**
 * BackButton — the one back control for every pushed screen (navigation contract rule 4,
 * docs/design-system.md §10). Came from inside Pare → real history Back (the previous screen
 * keeps its spot and filters); opened straight from a link → `fallbackHref` (default: the
 * tab's first screen, from the route → tab map), never out of the app. 44×44 hit area.
 */

'use client';

import { usePathname, useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { backAction, currentUrl, getEntryUrl } from '@/lib/navigation/back';
import { tabRootFor } from '@/lib/navigation/tabs';

export default function BackButton({ fallbackHref }: { fallbackHref?: string }) {
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const back = () => {
    if (backAction(getEntryUrl(), currentUrl()) === 'back') router.back();
    else router.push(fallbackHref ?? tabRootFor(pathname));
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
