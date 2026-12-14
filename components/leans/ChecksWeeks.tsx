/**
 * ChecksWeeks — "Week by week" on a checks prop page (Round 04; gallery `week`). Pure render of the
 * config's week columns (`PropChecks.his` / `.def`, lib/leans/propChecks):
 *
 *   his view   W · Opp · <stat> (dot) · the config's columns       newest first
 *   def view   W · Faced · <allowed> (+ extra allowed columns) · <who that game> (dot + name)   last 6 games
 *
 * Fits 393px without sideways scroll: every column is `minmax(0, …fr)` and a table with 7+ columns
 * goes DENSE (11px cells, 6px side padding, headers in sentence case with no tracking, wrapping at
 * spaces; each extra column weighted by its longest text, so "W 27–20" gets more room than "3").
 * Round 04 Part C; the 393px check (no sideways scroll, no cell spilling) is in e2e/leans.spec.ts.
 *
 * Dot = green when that number is on the lean's side of tonight's line (no lean: over), hollow
 * otherwise; the number is always written next to it, and screen readers hear "hit" / "miss".
 */

'use client';

import { useState } from 'react';
import { TeamAbbr } from '@/components/standings/StandingsRow';
import type { PropChecks, WhoCell } from '@/lib/leans/propChecks';
import type { PropSide } from '@/lib/leans/types';
import { shortPlayerName } from '@/lib/playerName';
import { LABEL11, WHY_BOX } from './ui';
import ViewToggle from './ViewToggle';

type View = 'his' | 'def';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function Dot({ hit }: { hit: boolean }) {
  return (
    <>
      <span
        aria-hidden
        className="inline-block flex-none rounded-full"
        style={{ width: 8, height: 8, boxSizing: 'border-box', ...(hit ? { background: 'var(--green)' } : { border: '1.5px solid var(--muted)' }) }}
      />
      <span className="sr-only">{hit ? 'hit' : 'miss'}</span>
    </>
  );
}

/** A table this wide (columns incl. W · Opp · stat) goes dense. */
const DENSE_AT = 7;

/** Dense column weight from its longest text (header word or cell): ~4 characters = 1fr, kept to 0.8–1.6. */
function weightOf(header: string, cells: readonly string[]): number {
  const len = Math.max(...header.split(/\s+/).map((w) => w.length), ...cells.map((c) => c.length));
  return Math.min(1.6, Math.max(0.8, len / 4));
}

const HEAD = { fontSize: 11, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase' as const, color: 'var(--subtext)', minHeight: 24, padding: '0 10px', borderBottom: '1px solid var(--hairline)' };
const HEAD_DENSE = { ...HEAD, letterSpacing: 0, textTransform: 'none' as const, lineHeight: '13px', padding: '3px 6px' };
const ROW = (i: number, dense = false) => ({ height: 32, padding: dense ? '0 6px' : '0 10px', borderTop: i > 0 ? '1px solid var(--hairline)' : 'none' }) as const;
const CELL = { fontSize: 12, fontWeight: 700, color: 'var(--text)', textAlign: 'center' as const };
const CELL_DENSE = { ...CELL, fontSize: 11 };

function Who({ who, side }: { who: WhoCell; side: PropSide | null }) {
  if (!who) return <span style={{ color: 'var(--muted)' }}>—</span>;
  if ('text' in who) return <span className="truncate">{who.text}</span>;
  const hit = side === 'under' ? !who.over : who.over;
  return (
    <>
      <Dot hit={hit} />
      <span>{fmt(who.value)}</span>
      {who.name && (
        <span className="truncate" style={{ fontWeight: 600, color: 'var(--subtext)' }}>
          {shortPlayerName(who.name)}
        </span>
      )}
    </>
  );
}

export interface ChecksWeeksProps {
  checks: Pick<PropChecks, 'his' | 'def' | 'leanSide'>;
  name: string;
  opp: string;
  initialView?: View;
}

export default function ChecksWeeks({ checks, name, opp, initialView = 'his' }: ChecksWeeksProps) {
  const [view, setView] = useState<View>(initialView);
  const { his, def, leanSide } = checks;
  if (his.rows.length === 0 && (def?.rows.length ?? 0) === 0) return null;
  const first = name.split(/\s+/)[0] ?? name;
  const options = def ? [{ id: 'his' as const, label: first }, { id: 'def' as const, label: opp }] : [{ id: 'his' as const, label: first }];
  const shown: View = def ? view : 'his';
  const extra = Math.max(0, his.cols.length - 3);
  const dense = his.cols.length >= DENSE_AT;
  const hisCols = dense
    ? `22px minmax(0,1fr) minmax(0,1.1fr) ${his.cols
        .slice(3)
        .map((h, j) => `minmax(0,${weightOf(h, his.rows.map((r) => r.cells[j] ?? '')).toFixed(2)}fr)`)
        .join(' ')}`
    : `28px minmax(0,1fr) minmax(0,1.2fr)${extra > 0 ? ` repeat(${extra}, minmax(0,.9fr))` : ''}`;
  const head = dense ? HEAD_DENSE : HEAD;
  const cell = dense ? CELL_DENSE : CELL;
  // W · Faced · allowed (+ extra) · who.
  const allowedCols = Math.max(1, (def?.cols.length ?? 4) - 3);
  const defCols = `28px minmax(0,.9fr) repeat(${allowedCols}, minmax(0,1fr)) minmax(0,2fr)`;
  return (
    <section data-checks-weeks aria-label="Week by week" className="flex flex-col" style={{ gap: 6 }}>
      <div className="flex items-center justify-between" style={{ gap: 8 }}>
        <h2 style={{ ...LABEL11, margin: 0 }}>Week by week</h2>
        {def && <ViewToggle id="leans-checks-weeks" label="Whose weeks" options={options} value={shown} onChange={setView} />}
      </div>
      {shown === 'his' ? (
        <div role="table" aria-label={`${name} week by week`} data-view="his" data-dense={dense ? 'yes' : undefined} style={WHY_BOX}>
          <div role="row" className="grid items-center" style={{ gridTemplateColumns: hisCols, ...head }}>
            {his.cols.map((h, i) => (
              <span key={h} role="columnheader" style={{ textAlign: i < 2 ? 'left' : 'center' }}>
                {h}
              </span>
            ))}
          </div>
          {his.rows.map((w, i) => (
            <div key={w.week} role="row" data-hit={w.hit ? 'yes' : 'no'} className="grid items-center tabular-nums" style={{ gridTemplateColumns: hisCols, ...ROW(i, dense) }}>
              <span role="cell" style={{ ...cell, textAlign: 'left', color: 'var(--subtext)' }}>
                {w.week}
              </span>
              <span role="cell" style={{ textAlign: 'left' }}>
                <TeamAbbr abbr={w.opp} size={12} />
              </span>
              <span role="cell" className="flex items-center justify-center" style={{ ...cell, gap: dense ? 4 : 5 }}>
                <Dot hit={w.hit} />
                {fmt(w.value)}
              </span>
              {w.cells.map((c, j) => (
                <span key={his.cols[j + 3] ?? j} role="cell" className="whitespace-nowrap" style={cell}>
                  {c}
                </span>
              ))}
            </div>
          ))}
        </div>
      ) : (
        def && (
          <div role="table" aria-label={`${opp} week by week`} data-view="def" style={WHY_BOX}>
            <div role="row" className="grid items-center" style={{ gridTemplateColumns: defCols, ...HEAD }}>
              {def.cols.map((h, i) => (
                <span key={h} role="columnheader" style={{ textAlign: i < 2 ? 'left' : 'center' }}>
                  {h}
                </span>
              ))}
            </div>
            {def.rows.map((w, i) => (
              <div key={w.week} role="row" className="grid items-center tabular-nums" style={{ gridTemplateColumns: defCols, ...ROW(i) }}>
                <span role="cell" style={{ ...CELL, textAlign: 'left', color: 'var(--subtext)' }}>
                  {w.week}
                </span>
                <span role="cell" style={{ textAlign: 'left' }}>
                  <TeamAbbr abbr={w.faced} size={12} />
                </span>
                <span role="cell" className="whitespace-nowrap" style={CELL}>
                  {w.allowed}
                </span>
                {w.extra.map((c, j) => (
                  <span key={def.cols[j + 3] ?? j} role="cell" className="whitespace-nowrap" style={CELL}>
                    {c}
                  </span>
                ))}
                <span role="cell" className="flex min-w-0 items-center justify-center" style={{ ...CELL, gap: 5 }}>
                  <Who who={w.who} side={leanSide} />
                </span>
              </div>
            ))}
          </div>
        )
      )}
    </section>
  );
}
