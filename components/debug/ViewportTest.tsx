/**
 * ViewportTest — TEMPORARY screen-fit test for the home-screen app (PWA) bottom bar
 * (audit: docs/plans/leans/reports/05-bottom-gap-audit.md). Delete after the fix ships.
 *
 * Eight full-height bars, one per way of saying "full screen height". The page behind them is
 * painted gold while this screen is open, so:
 *   - a bar that reaches the bottom edge = that rule fills the screen;
 *   - gold under a bar = the page is taller than that rule;
 *   - black under every bar = the strip is outside the page (iOS), not page background.
 * The panel lists the raw numbers iOS reports, so one screenshot settles the root cause.
 */

'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

interface Bar {
  id: string;
  rule: string;
  style: CSSProperties;
}

/** Height of the screen in the current orientation (iOS keeps screen.* in portrait). */
function screenHeightNow(): number {
  const portrait = window.innerHeight >= window.innerWidth;
  return portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
}

function bars(screenH: number | null): Bar[] {
  return [
    { id: 'A', rule: '100dvh', style: { top: 0, height: '100dvh' } },
    { id: 'B', rule: '100svh', style: { top: 0, height: '100svh' } },
    { id: 'C', rule: '100lvh', style: { top: 0, height: '100lvh' } },
    { id: 'D', rule: '100vh', style: { top: 0, height: '100vh' } },
    { id: 'E', rule: 'height 100%', style: { top: 0, height: '100%' } },
    { id: 'F', rule: 'top 0 + bottom 0', style: { top: 0, bottom: 0 } },
    { id: 'G', rule: '--app-h (today)', style: { top: 0, height: 'var(--app-h, 100dvh)' } },
    { id: 'H', rule: 'screen height (JS)', style: { top: 0, height: screenH != null ? `${screenH}px` : 0 } },
  ];
}

/**
 * Round 2 toggles (screenshot 1: innerHeight 793 vs screen 852, gap = top safe area 59):
 * candidate fixes that make the page itself reach the bottom edge. Applied to <html>/<body>
 * inline while this screen is open; "Off" and leaving the page put them back.
 */
type FixMode = 'off' | 'lvh' | 'safeTop';
const FIXES: { mode: FixMode; label: string; html: string; rule: string }[] = [
  { mode: 'off', label: 'Off', html: '', rule: 'the shipped CSS (globals.css, home-screen app only)' },
  { mode: 'lvh', label: '1 · 100lvh', html: '100lvh', rule: 'html height 100lvh, body 100%' },
  { mode: 'safeTop', label: '2 · 100%+top', html: 'calc(100% + env(safe-area-inset-top))', rule: 'html height 100% + top safe area, body 100%' },
];

interface Readings {
  fix: string;
  standalone: boolean;
  inner: string;
  outerH: number;
  clientH: number;
  vv: string;
  screen: string;
  availH: number;
  dpr: number;
  appH: string;
  safe: string;
  bottoms: string;
}

export default function ViewportTest() {
  const [screenH, setScreenH] = useState<number | null>(null);
  const [r, setR] = useState<Readings | null>(null);
  const [fix, setFix] = useState<FixMode>('off');
  const barRefs = useRef<(HTMLDivElement | null)[]>([]);
  const probeRef = useRef<HTMLDivElement | null>(null);

  const measure = useCallback(() => {
    setScreenH(screenHeightNow());
    const vv = window.visualViewport;
    const probe = probeRef.current ? getComputedStyle(probeRef.current) : null;
    const nav = navigator as Navigator & { standalone?: boolean };
    const cs = getComputedStyle(document.documentElement);
    setR({
      fix: `${document.documentElement.dataset.vtFix ?? 'off'} (html ${Math.round(parseFloat(cs.height))}px)`,
      standalone: window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true,
      inner: `${window.innerWidth} × ${window.innerHeight}`,
      outerH: window.outerHeight,
      clientH: document.documentElement.clientHeight,
      vv: vv ? `${Math.round(vv.height)} (top ${Math.round(vv.offsetTop)})` : 'n/a',
      screen: `${screen.width} × ${screen.height}`,
      availH: screen.availHeight,
      dpr: window.devicePixelRatio,
      appH: document.documentElement.style.getPropertyValue('--app-h') || '(unset)',
      safe: probe ? `T ${probe.paddingTop} · B ${probe.paddingBottom} · L ${probe.paddingLeft} · R ${probe.paddingRight}` : 'n/a',
      bottoms: barRefs.current.map((el, i) => `${String.fromCharCode(65 + i)} ${el ? Math.round(el.getBoundingClientRect().bottom) : '?'}`).join(' · '),
    });
  }, []);

  // Gold page behind the bars while open; put the old background back on leave.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prev = [html.style.background, body.style.background];
    html.style.background = 'var(--gold)';
    body.style.background = 'var(--gold)';
    return () => {
      html.style.background = prev[0];
      body.style.background = prev[1];
    };
  }, []);

  // Apply the chosen candidate fix to <html>/<body>; undo on change and on leave. Re-measure
  // after iOS has re-laid out (two frames + a late pass).
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prev = [html.style.height, body.style.height];
    const f = FIXES.find((x) => x.mode === fix);
    if (f && f.html) {
      html.style.height = f.html;
      body.style.height = '100%';
    }
    html.dataset.vtFix = fix;
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(measure); });
    const late = window.setTimeout(measure, 400);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
      html.style.height = prev[0];
      body.style.height = prev[1];
      delete html.dataset.vtFix;
    };
  }, [fix, measure]);

  // Measure now, after first paint settles, and on every size change.
  useEffect(() => {
    measure();
    const late = window.setTimeout(measure, 600);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(late);
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  }, [measure]);

  // Bottoms are read from the bars, so re-read once the H bar has its height.
  useEffect(() => {
    if (screenH != null) measure();
  }, [screenH, measure]);

  const list = bars(screenH);
  const rows: [string, string][] = r
    ? [
        ['Fix on', r.fix],
        ['Home-screen app', r.standalone ? 'yes' : 'no'],
        ['innerWidth × innerHeight', r.inner],
        ['outerHeight', String(r.outerH)],
        ['html clientHeight', String(r.clientH)],
        ['visualViewport height', r.vv],
        ['screen', r.screen],
        ['screen.availHeight', String(r.availH)],
        ['devicePixelRatio', String(r.dpr)],
        ['--app-h (set at launch)', r.appH],
        ['safe-area insets', r.safe],
        ['bar bottoms (px)', r.bottoms],
      ]
    : [];

  return (
    <div data-testid="viewport-test">
      {/* Reads env(safe-area-inset-*) as numbers. */}
      <div
        ref={probeRef}
        aria-hidden
        style={{
          position: 'fixed', visibility: 'hidden', pointerEvents: 'none',
          paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)',
          paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)',
        }}
      />

      {list.map((b, i) => (
        <div
          key={b.id}
          ref={(el) => { barRefs.current[i] = el; }}
          data-bar={b.id}
          aria-hidden
          className="flex flex-col items-center justify-end"
          style={{
            position: 'fixed',
            zIndex: 60,
            left: `${i * 12.5}%`,
            width: 'calc(12.5% - 2px)',
            background: i % 2 === 0 ? 'var(--bg-deep)' : 'var(--card)',
            borderBottom: '3px solid var(--red)',
            ...b.style,
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 900, color: 'var(--text)', paddingBottom: 6 }}>{b.id}</span>
        </div>
      ))}

      <section
        aria-label="Screen readings"
        className="fixed overflow-y-auto"
        style={{
          zIndex: 61,
          top: 'calc(env(safe-area-inset-top) + 8px)',
          left: 8,
          right: 8,
          maxHeight: '58%',
          padding: 12,
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--hairline)',
          background: 'var(--bg-deep)',
          color: 'var(--text)',
          fontSize: 12,
          lineHeight: 1.45,
        }}
      >
        <h1 style={{ fontSize: 15, fontWeight: 900, marginBottom: 6 }}>Screen-fit test (temporary)</h1>
        <p style={{ color: 'var(--subtext)', marginBottom: 8 }}>
          Screenshot this in the home-screen app. A bar that touches the bottom edge fills the screen. Gold below a bar means that bar is too short.
        </p>
        <div role="group" aria-label="Candidate fix" className="flex" style={{ gap: 6, marginBottom: 8 }}>
          {FIXES.map((f) => (
            <button
              key={f.mode}
              type="button"
              aria-pressed={fix === f.mode}
              onClick={() => setFix(f.mode)}
              className="touch-optimized flex-1 rounded-full active:opacity-70"
              style={{
                height: 44,
                fontSize: 12,
                fontWeight: 800,
                background: fix === f.mode ? 'var(--gold)' : 'transparent',
                color: fix === f.mode ? 'var(--bg-deep)' : 'var(--text)',
                border: '1px solid var(--hairline)',
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <p style={{ color: 'var(--subtext)', marginBottom: 8 }}>
          Fix: {FIXES.find((f) => f.mode === fix)?.rule}. Tap 1, screenshot; tap 2, screenshot.
        </p>
        <dl className="grid" style={{ gridTemplateColumns: 'auto 1fr', columnGap: 10, rowGap: 2 }}>
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt style={{ color: 'var(--subtext)' }}>{k}</dt>
              <dd style={{ fontFamily: 'ui-monospace, monospace', wordBreak: 'break-word' }}>{v}</dd>
            </div>
          ))}
        </dl>
        <ul style={{ marginTop: 8, color: 'var(--subtext)' }}>
          {list.map((b) => (
            <li key={b.id}>
              <span style={{ color: 'var(--text)', fontWeight: 800 }}>{b.id}</span> = {b.rule}
            </li>
          ))}
        </ul>
        <div className="flex" style={{ gap: 8, marginTop: 10 }}>
          <button
            type="button"
            onClick={measure}
            className="touch-optimized flex-1 rounded-full active:opacity-70"
            style={{ height: 44, fontSize: 13, fontWeight: 800, background: 'var(--gold)', color: 'var(--bg-deep)' }}
          >
            Measure again
          </button>
          <Link
            href="/about"
            className="touch-optimized flex flex-1 items-center justify-center rounded-full active:opacity-70"
            style={{ height: 44, fontSize: 13, fontWeight: 800, border: '1px solid var(--hairline)', color: 'var(--text)' }}
          >
            Close
          </Link>
        </div>
      </section>
    </div>
  );
}
