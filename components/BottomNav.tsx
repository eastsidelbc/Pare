/**
 * BottomNav — the single, persistent app footer (Vision Step 5), styled as a
 * floating "pill" capsule (modern-iPhone style).
 *
 * Mounted ONCE in the root layout (outside every page/route and outside the
 * compare swipe container), so it never unmounts, re-animates, or "switches"
 * when navigating or swiping comparison tabs. Active state is derived purely
 * from the pathname.
 *
 * The gold active-highlight is a single shared element (framer-motion
 * `layoutId`), so on each route change it SLIDES from the old tab to the new one
 * instead of blinking on/off — a smooth spring across the tabs.
 * Layout = "N3" (My Team P4, 2026-10-07; design-system §9.4 Nav): 5 tabs, an 18px
 * icon stacked over an 11px label, items 66×48 — fits 393px with ≥44px targets.
 * Pill + label colors are the shared glass-toggle recipe (`ActivePill`, `glassControl`),
 * also used by the header capsules; this nav owns layoutId 'nav-active-pill'.
 *
 * A centered, rounded capsule floating 21pt above the bottom edge like the iOS 26
 * native tab bar — inside the home-indicator zone, not on top of it (`--nav-bottom`). Pinned on
 * its own, never inside a full-width bottom bar (see the comment in the render).
 */

'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, GitCompareArrows, ListOrdered, Scale, Shirt, Trophy, type LucideIcon } from 'lucide-react';
import ActivePill from '@/components/ui/ActivePill';
import { recordEntryUrl } from '@/lib/navigation/back';
import { GlassLabel, glassColor, GLASS_COLOR_TRANSITION } from '@/components/ui/glassControl';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
}

/**
 * Standings left the nav for the Leans tab (Leans DECISIONS §2–3, 2026-10-14); it now
 * opens from the Home header's ListOrdered button. Kept here so swapping it back is one
 * line: put `STANDINGS,` in place of the Leans row in ITEMS.
 */
export const STANDINGS: NavItem = { href: '/standings', label: 'Standings', icon: ListOrdered, isActive: (p) => p.startsWith('/standings') };

const ITEMS: NavItem[] = [
  { href: '/', label: 'Home', icon: CalendarDays, isActive: (p) => p === '/' },
  { href: '/compare', label: 'Compare', icon: GitCompareArrows, isActive: (p) => p.startsWith('/compare') },
  { href: '/leans', label: 'Leans', icon: Scale, isActive: (p) => p.startsWith('/leans') },
  { href: '/leaderboards', label: 'Leaders', icon: Trophy, isActive: (p) => p.startsWith('/leaderboards') },
  { href: '/myteam', label: 'Fantasy', icon: Shirt, isActive: (p) => p.startsWith('/myteam') },
];

export default function BottomNav() {
  const pathname = usePathname() ?? '/';
  // Mounted once in the root layout: the first URL of this visit, for every BackButton.
  useEffect(recordEntryUrl, []);

  return (
      // The capsule is pinned on its own (no full-width holder on the bottom edge): iOS 26
      // Safari treats a fixed element that touches the bottom edge and spans the width as the
      // page's own bar and paints a solid strip under its toolbar. Off the edge and pill-wide,
      // the page runs behind Safari's toolbar and the pill rides above it
      // (docs/devnotes/2026-12-15-nonav-safari-test.md).
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 z-40 mx-auto flex w-max items-center overflow-hidden rounded-full"
        style={{
          bottom: 'var(--nav-bottom)',
          height: 'var(--nav-pill-h)',
          padding: 5,
          gap: 2,
          // Neon Frame (Round 4 "K"): darkest layer of the surface ladder (--nav-bg)
          // so the capsule separates from the page, with a faint edge.
          background: 'var(--nav-bg)',
          border: '1px solid var(--glass-edge)',
          boxShadow: 'var(--shadow-pop)',
          // No backdrop-filter blur (perf Pass 4): --nav-bg is 94% opaque, so the
          // blur was invisible (pixel diff with vs without: max 2/255) but made the
          // phone re-blur whatever scrolled or animated under the nav every frame.
        }}
      >
        {ITEMS.map((item) => {
          const active = item.isActive(pathname);
          const color = glassColor(active);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className="relative flex flex-col items-center justify-center gap-[3px] rounded-full touch-optimized active:opacity-70"
              style={{ width: 66, height: 48 }}
            >
              {/* Sliding gold neon outline — one shared element that glides between tabs. */}
              {active && <ActivePill layoutId="nav-active-pill" />}
              <Icon
                size={18}
                aria-hidden
                style={{ color, position: 'relative', zIndex: 1, transition: GLASS_COLOR_TRANSITION }}
                strokeWidth={active ? 2.4 : 2}
              />
              <GlassLabel active={active} style={{ fontSize: '11px', lineHeight: 1 }}>
                {item.label}
              </GlassLabel>
            </Link>
          );
        })}
      </nav>
  );
}
