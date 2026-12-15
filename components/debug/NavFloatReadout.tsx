/**
 * TEMPORARY (Safari bottom-strip test, 2026-12-15) — only with `?navfloat=1`
 * (`<html data-navfloat>`). Shows what Safari reports while its toolbar grows and shrinks, to
 * learn whether the floating pill can be lifted above Safari's toolbar with CSS alone
 * (safe-area bottom) or needs a measured offset. Delete with the switch
 * (dev note docs/devnotes/2026-12-15-nonav-safari-test.md).
 */

'use client';

import { useEffect, useRef, useState } from 'react';

type Reading = Record<string, string>;

function read(probe: HTMLElement): Reading {
  const vv = window.visualViewport;
  const nav = document.querySelector('nav[aria-label="Primary"]');
  const r = nav?.getBoundingClientRect();
  const sab = getComputedStyle(probe).paddingBottom;
  return {
    innerHeight: String(window.innerHeight),
    'html clientHeight': String(document.documentElement.clientHeight),
    'visualViewport h / top': vv ? `${Math.round(vv.height)} / ${Math.round(vv.offsetTop)}` : '—',
    'screen h': String(window.screen.height),
    'safe-area bottom': sab,
    'toolbar gap (screen − inner)': String(window.screen.height - window.innerHeight),
    'pill top / bottom': r ? `${Math.round(r.top)} / ${Math.round(r.bottom)}` : '—',
    scrollY: String(Math.round(window.scrollY)),
  };
}

export default function NavFloatReadout() {
  const [on, setOn] = useState(false);
  const [reading, setReading] = useState<Reading>({});
  const probeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOn(document.documentElement.hasAttribute('data-navfloat'));
  }, []);

  useEffect(() => {
    if (!on) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => probeRef.current && setReading(read(probeRef.current)));
    };
    update();
    const vv = window.visualViewport;
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true });
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update);
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
    };
  }, [on]);

  if (!on) return null;
  return (
    <div
      role="region"
      aria-label="Nav float readings"
      className="pointer-events-none fixed left-1/2 z-50 -translate-x-1/2 rounded-lg px-3 py-2"
      style={{
        top: 'calc(var(--header-h, 60px) + 8px)',
        background: 'var(--nav-bg)',
        border: '1px solid var(--glass-edge)',
        fontSize: 11,
        lineHeight: 1.45,
        color: 'var(--text)',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <div ref={probeRef} aria-hidden style={{ position: 'absolute', paddingBottom: 'env(safe-area-inset-bottom)' }} />
      {Object.entries(reading).map(([k, v]) => (
        <div key={k}>
          <span style={{ color: 'var(--subtext)' }}>{k}:</span> {v}
        </div>
      ))}
    </div>
  );
}
