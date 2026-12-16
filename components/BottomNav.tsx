/**
 * BottomNav — the single, persistent app footer (Vision Step 5), styled as a
 * floating "pill" capsule (modern-iPhone style).
 *
 * Mounted ONCE in the root layout (outside every page/route and outside the
 * compare swipe container), so it never unmounts, re-animates, or "switches"
 * when navigating or swiping comparison tabs. The active tab comes from the route → tab map
 * (pushed screens light their tab), and taps follow the navigation contract (rule 3,
 * docs/design-system.md §10; lib/navigation/tabs.ts): another tab → its last screen at its
 * last spot; the tab you're on → its first screen at its spot (like iOS popping to the root),
 * then scroll to top.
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

import { useEffect, type CSSProperties, type MouseEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, GitCompareArrows, Scale, Shirt, Trophy, type LucideIcon } from 'lucide-react';
import ActivePill from '@/components/ui/ActivePill';
import { arrivals, currentUrl } from '@/lib/navigation/back';
import { markReturn } from '@/lib/navigation/place';
import { tabForPath, tabMemory, tabTapAction, type TabId } from '@/lib/navigation/tabs';
import { GlassLabel, glassColor, GLASS_COLOR_TRANSITION } from '@/components/ui/glassControl';

interface NavItem {
  tab: TabId;
  label: string;
  icon: LucideIcon;
}

/** Standings is a pushed screen of Home (Home header pill), not a tab (contract rule 2). */
const ITEMS: NavItem[] = [
  { tab: 'home', label: 'Home', icon: CalendarDays },
  { tab: 'compare', label: 'Compare', icon: GitCompareArrows },
  { tab: 'leans', label: 'Leans', icon: Scale },
  { tab: 'leaders', label: 'Leaders', icon: Trophy },
  { tab: 'fantasy', label: 'Fantasy', icon: Shirt },
];

const plainClick = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

export default function BottomNav() {
  const pathname = usePathname() ?? '/';
  const activeTab = tabForPath(pathname);
  // Mounted once in the root layout. Each screen you land on becomes its tab's last screen
  // (contract rule 3), and BackButton learns where it came from (rule 4).
  useEffect(() => {
    tabMemory.remember(currentUrl());
    arrivals.arrive(currentUrl());
  }, [pathname]);
  // A view switch only replaces the query (Leans Games ⇄ Props), so the screen's URL is read
  // again on every tap, before the tap navigates (capture phase runs before React's handlers).
  useEffect(() => {
    const onTapAnywhere = () => tabMemory.remember(currentUrl());
    document.addEventListener('click', onTapAnywhere, true);
    return () => document.removeEventListener('click', onTapAnywhere, true);
  }, []);

  /**
   * Contract rule 3. 'switch' and 'root' are the Link's own navigation, with `scroll={false}`: the
   * screen lands on its spot before paint (`usePlace`) instead of Next's jump to the top first.
   * 'top' stays put.
   */
  const onTap = (e: MouseEvent, tab: TabId, href: string) => {
    if (!plainClick(e)) return;
    const action = tabTapAction(tab, pathname);
    if (action === 'switch' || action === 'root') {
      // Back to that tab's last screen, or down to the tab's first screen: both at their spot.
      markReturn(href);
    } else if (action === 'top') {
      e.preventDefault();
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
      window.scrollTo({ top: 0, behavior });
      // A fit-screen page (Compare) scrolls inside its panes (PageShell fit mode).
      document.querySelectorAll('[data-scroll-pane]').forEach((el) => el.scrollTo({ top: 0, behavior }));
    }
  };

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
          // Glass (Kobe, 2026-12-15): a darker-than-page tint the page shows through, blurred
          // like Safari's own glass buttons. Pill only; header capsules keep --nav-bg.
          background: 'var(--nav-pill-bg)',
          backdropFilter: 'var(--nav-pill-blur)',
          WebkitBackdropFilter: 'var(--nav-pill-blur)',
          border: '1px solid var(--glass-edge)',
          boxShadow: 'var(--shadow-pop)',
          // Inactive labels: --glass-off is only 3.3:1 over the thinner tint on a bright row;
          // the pill's own grey keeps ≥ 4.5:1 (design-system §9.4 Nav).
          '--glass-off': 'var(--nav-pill-off)',
        } as CSSProperties}
      >
        {ITEMS.map((item) => {
          const active = item.tab === activeTab;
          // The tab you're on → its first screen (in its last view); another tab → its last screen.
          const href = active ? tabMemory.root(item.tab) : tabMemory.target(item.tab);
          const color = glassColor(active);
          const Icon = item.icon;
          return (
            <Link
              key={item.tab}
              href={href}
              scroll={false}
              onClick={(e) => onTap(e, item.tab, href)}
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
