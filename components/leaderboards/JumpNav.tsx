/**
 * JumpNav — the Leaders header jump capsule (FAN · OFF · DEF · ST · R) with a
 * "you are here" marker (client).
 *
 * Each link is a plain in-page anchor; the document scrolls (PageShell), and the target lands
 * below the sticky header via `html { scroll-padding-top: var(--header-h) }`.
 * The section you're reading wears the glass-toggle active look shared with the bottom
 * nav (sliding gold pill — `ActivePill` 'leaders-jump' — + gold-bright 700 label), and
 * it follows you as you scroll.
 *
 * How "current section" is decided: on window scroll (passive, at most once per frame) take the
 * last section whose top has reached the band under the sticky header; at the very bottom
 * the last section wins (Rookies can be too short to reach the top; rule in `currentSection.ts`). Reads 5 rects per
 * frame, no state change unless the section actually changes — so the pill slides only
 * when the section changes, never per scroll frame (§9.8).
 *
 * Tap lock: a tapped link stays lit until the reader scrolls by hand (wheel / touch /
 * key). Otherwise a section too short to reach the top band (e.g. ST above a short
 * Rookies block) would flip to the bottom rule right after the jump, and the pill would
 * slide twice.
 */

'use client';

import { useEffect, useRef, useState } from 'react';
import { LayoutGroup } from 'framer-motion';
import ActivePill from '@/components/ui/ActivePill';
import { GlassLabel, glassCapsule } from '@/components/ui/glassControl';
import { currentSection } from './currentSection';

export interface JumpLink {
  label: string;
  id: string;
  name: string;
}

/** A section counts as "current" once its top is within this many px of the header's bottom. */
const ACTIVE_BAND_PX = 64;

export default function JumpNav({ links }: { links: JumpLink[] }) {
  const [active, setActive] = useState(links[0]?.id ?? '');
  const ids = links.map((l) => l.id).join(',');
  const linksRef = useRef(links);
  linksRef.current = links;
  /** True between a link tap and the reader's next manual scroll. */
  const tapLockRef = useRef(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const sections = linksRef.current
      .map((l) => document.getElementById(l.id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;
    const header = navRef.current?.closest('header');
    const root = document.documentElement;

    let frame = 0;
    const update = () => {
      frame = 0;
      if (tapLockRef.current) return;
      const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
      const atBottom = window.scrollY + window.innerHeight >= root.scrollHeight - 2;
      const tops = sections.map((s) => s.getBoundingClientRect().top);
      const current = sections[currentSection(tops, headerBottom, ACTIVE_BAND_PX, atBottom)].id;
      setActive((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const unlock = () => {
      tapLockRef.current = false;
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ids]);

  return (
    <LayoutGroup id="leaders-jump">
      <nav ref={navRef} aria-label="Jump to section" className="flex flex-none items-center rounded-full" style={glassCapsule}>
        {links.map((l) => {
          const on = l.id === active;
          return (
            <a
              key={l.id}
              href={`#${l.id}`}
              onClick={() => {
                tapLockRef.current = true;
                setActive(l.id);
              }}
              aria-label={`Jump to ${l.name}`}
              aria-current={on ? 'location' : undefined}
              // 30px drawn, 44px tap area (Apple HIG), at least 30px wide.
              className="pare-hit44 touch-optimized relative flex items-center justify-center rounded-full px-2 active:opacity-70"
              style={{ height: 30, minWidth: 30, fontSize: '11px', textDecoration: 'none' }}
            >
              {on && <ActivePill layoutId="leaders-jump" />}
              <GlassLabel active={on} style={{ letterSpacing: '0.06em' }}>
                {l.label}
              </GlassLabel>
            </a>
          );
        })}
      </nav>
    </LayoutGroup>
  );
}
