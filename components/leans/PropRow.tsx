/**
 * PropRow — one prop on the game screen (Round 07 B3 / B4, docs/plans/leans/prompts/07-game-props-cleanup.md).
 * Used in all three sections (Pare Leans · Likely to score · the position tabs). The closed row is
 * the button (≥ 56px, `aria-expanded`); tap opens the card in place, several can be open.
 *
 *   (WR) Ladd McConkey                      O/U 5.5
 *        LAC · vs SF · Receptions           [No lean]   ˅
 *        Under in 8 of 10  ● ● ● ● ○ ○                [⚠ Mixed]
 *
 * Opened = today's PropBody minus what the row shows (no header / pill / tally): QB-TD note · record
 * line · game bars (green over / red under) · the 4 check rows · Other lines · "Full prop page ›".
 * No ▲ / ▼ check counts on the row or the opened card (Kobe: too noisy) — they stay on the full page.
 *
 * Not color alone: the record says Over / Under / Split in words; the dots differ in shape (over =
 * filled, under = ring) and carry screen-reader text; ⚠ Mixed is a word.
 */

import { ChevronDown, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import PositionCircle from '@/components/myteam/PositionCircle';
import { LIST_CARD } from '@/components/myteam/style';
import { TeamAbbr } from '@/components/standings/StandingsRow';
import type { EvaluatedProp, WhyRow } from '@/lib/leans/evaluate';
import { PROP_STAT_LABEL } from '@/lib/leans/format';
import type { PropChecks } from '@/lib/leans/propChecks';
import { otherLines, previewOf, recordLine, type Dot, type RecordSide } from '@/lib/leans/propPreview';
import { CheckRows } from './CheckRows';
import GameLogBars from './GameLogBars';
import HitDots from './HitDots';
import LeanPill from './LeanPill';
import PropLine from './PropLine';
import { circlePlayer, propHref } from './propLinks';
import { LABEL9, WhyList } from './ui';

export interface PropRowItem {
  e: EvaluatedProp;
  why: readonly WhyRow[];
  checks?: PropChecks | null;
  book?: number | null;
}

const SIDE_COLOR: Readonly<Record<RecordSide, string>> = {
  over: 'var(--lean-over)',
  under: 'var(--lean-under)',
  split: 'var(--subtext)',
};

/** The chip under the line: OVER / UNDER (a tested lean), Data only, Few games, No lean. */
function chipOf(e: EvaluatedProp, checks: PropChecks | null | undefined, likely: boolean) {
  const v = e.lean?.verdict;
  if (v === 'over' || v === 'under') return { verdict: v, text: v.toUpperCase() } as const;
  if (likely) return { verdict: 'none', text: 'Likely to score' } as const;
  if (checks?.top.kind === 'data') return { verdict: 'none', text: 'Data only' } as const;
  if (v === 'not-enough') return { verdict: 'not-enough', text: 'Few games' } as const;
  return { verdict: 'none', text: e.lean ? 'No lean' : 'Checking…' } as const;
}

/** Right side, top: a lean's arrow + line in its color, TD's season %, else "O/U 5.5". */
function LineText({ e, checks }: { e: EvaluatedProp; checks: PropChecks | null | undefined }) {
  const { prop } = e;
  const v = e.lean?.verdict;
  if (v === 'over' || v === 'under') return <PropLine side={v} line={prop.line} stat={prop.stat} />;
  if (checks && checks.yes === 'td') return <>{checks.lineText.text}</>;
  if (checks && !checks.lineText.arrow) return <>{checks.lineText.text}</>;
  return <>O/U {prop.line}</>;
}

/** Last 6 games, oldest → newest: over / scored = filled, under / no TD = ring. */
function Dots({ dots, td }: { dots: readonly Dot[]; td: boolean }) {
  const words = dots.map((d) => (td ? (d === 'over' ? 'TD' : 'no TD') : d)).join(', ');
  return (
    <span data-row-dots role="img" aria-label={`Last ${dots.length}, oldest first: ${words}`} className="inline-flex flex-none items-center" style={{ gap: 3 }}>
      {dots.map((d, i) => (
        <span
          key={i}
          data-dot={d}
          className="block rounded-full"
          style={d === 'over' ? { width: 7, height: 7, background: 'var(--lean-over)' } : { width: 7, height: 7, border: '1.5px solid var(--lean-under)' }}
        />
      ))}
    </span>
  );
}

function MixedChip() {
  return (
    <span
      data-mixed
      className="inline-flex flex-none items-center whitespace-nowrap"
      style={{
        gap: 3,
        height: 20,
        padding: '0 7px',
        borderRadius: 'var(--radius-sm)',
        fontSize: 11,
        fontWeight: 700,
        color: 'var(--subtext)',
        border: '1px solid var(--frame-mid)',
        background: 'color-mix(in srgb, var(--subtext) 10%, transparent)',
      }}
    >
      <span aria-hidden>⚠</span> Mixed
    </span>
  );
}

/** "OTHER LINES · HIS GAMES THIS SEASON" — 3 chips, today's gold-edged + "now" (A9). */
function OtherLines({ checks }: { checks: PropChecks }) {
  const lines = otherLines(checks);
  if (!lines) return null;
  return (
    <div data-other-lines className="flex flex-col" style={{ gap: 6, lineHeight: 'normal' }}>
      <div style={LABEL9}>Other lines · his games this season</div>
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${lines.length}, minmax(0, 1fr))`,
          gap: 6,
        }}
      >
        {lines.map((l) => (
          <div
            key={l.line}
            data-other-line={l.now ? 'now' : 'other'}
            className="flex flex-col items-center text-center"
            style={{
              gap: 2,
              padding: '7px 4px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--nav-bg)',
              border: l.now ? '1.5px solid var(--gold)' : '1px solid var(--hairline)',
            }}
          >
            <span className="tabular-nums" style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>
              {l.line}
              {l.now && (
                <span
                  style={{
                    marginLeft: 4,
                    fontSize: 11,
                    fontWeight: 700,
                    color: 'var(--gold)',
                  }}
                >
                  now
                </span>
              )}
            </span>
            <span
              className="tabular-nums"
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: SIDE_COLOR[l.side],
              }}
            >
              {l.text}
            </span>
          </div>
        ))}
      </div>
      <p
        style={{
          margin: 0,
          fontSize: 11,
          fontWeight: 600,
          color: 'var(--subtext)',
          lineHeight: 1.4,
        }}
      >
        Lower line = over hits more · higher line = under hits more. Both usually pay less.
      </p>
    </div>
  );
}

/** The opened card (B4). */
function PropOpened({ item, id }: { item: PropRowItem; id: string }) {
  const { e, why, checks } = item;
  const record = recordLine(e, checks?.hits ?? e.lean?.hits ?? null);
  return (
    <div id={id} data-prop-open className="flex flex-col" style={{ gap: 12, padding: '0 12px 12px' }}>
      {checks?.note && (
        <p
          data-prop-note
          style={{
            margin: 0,
            fontSize: 12,
            fontWeight: 700,
            color: 'var(--gold-bright)',
            lineHeight: 'normal',
          }}
        >
          {checks.note}
        </p>
      )}
      {record && (
        <p
          data-record={record.side}
          style={{
            margin: 0,
            fontSize: 12,
            fontWeight: 700,
            color: SIDE_COLOR[record.side],
            lineHeight: 1.35,
          }}
        >
          {record.text}
        </p>
      )}
      {checks ? <GameLogBars bars={checks.bars} tone="side" /> : e.lean && e.lean.hits.length > 0 && <HitDots hits={e.lean.hits} side={e.prop.side} />}
      {checks ? <CheckRows rows={checks.preview} words={checks.dirWords} /> : <WhyList rows={why} />}
      {checks && <OtherLines checks={checks} />}
      <Link
        href={propHref(e.prop.id)}
        data-full-prop
        className="inline-flex items-center justify-center touch-optimized active:opacity-70"
        style={{
          minHeight: 44,
          gap: 4,
          fontSize: 13,
          fontWeight: 800,
          color: 'var(--gold-bright)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--glass-edge)',
          background: 'var(--nav-bg)',
        }}
      >
        Full prop page
        <ChevronRight size={15} strokeWidth={2.6} aria-hidden />
      </Link>
    </div>
  );
}

export interface PropRowProps {
  item: PropRowItem;
  open: boolean;
  onToggle: () => void;
  /** Pare Leans section: gold-edged card. */
  gold?: boolean;
  /** Likely to score section: chip reads "Likely to score". */
  likely?: boolean;
}

export default function PropRow({ item, open, onToggle, gold = false, likely = false }: PropRowProps) {
  const { e, checks } = item;
  const { prop } = e;
  const preview = previewOf(e, checks ?? null);
  const chip = chipOf(e, checks, likely);
  const bodyId = `prop-${prop.id.replace(/[^A-Za-z0-9_-]/g, '-')}`;
  const td = prop.stat === 'anytime_td';
  return (
    <div
      data-prop-row={prop.id}
      data-open={open ? 'yes' : 'no'}
      style={{
        ...LIST_CARD,
        ...(gold
          ? {
              border: '1px solid color-mix(in srgb, var(--gold) 55%, transparent)',
            }
          : null),
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={open ? bodyId : undefined}
        className="flex w-full flex-col text-left touch-optimized active:opacity-80"
        style={{
          minHeight: 56,
          padding: '10px 10px 10px 12px',
          gap: 6,
          lineHeight: 'normal',
        }}
      >
        <span className="flex w-full items-center" style={{ gap: 10 }}>
          <PositionCircle player={circlePlayer(prop, e.player?.injury ?? null)} size={34} />
          <span className="flex min-w-0 flex-1 flex-col" style={{ gap: 3 }}>
            <span className="truncate" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
              {prop.playerName}
            </span>
            <span
              className="flex min-w-0 items-center whitespace-nowrap"
              style={{
                gap: 4,
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--subtext)',
              }}
            >
              <TeamAbbr abbr={prop.team} size={11} />
              <span className="truncate">
                · {prop.home ? 'vs' : '@'} {prop.opp} · {PROP_STAT_LABEL[prop.stat]}
              </span>
            </span>
          </span>
          <span className="flex flex-none flex-col items-end" style={{ gap: 4 }}>
            <span data-row-line className="tabular-nums whitespace-nowrap" style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>
              <LineText e={e} checks={checks} />
            </span>
            <LeanPill verdict={chip.verdict} text={chip.text} />
          </span>
          <ChevronDown
            size={16}
            strokeWidth={2.6}
            aria-hidden
            className="flex-none"
            style={{
              color: 'var(--subtext)',
              transition: 'transform .18s ease',
              transform: open ? 'rotate(180deg)' : 'none',
            }}
          />
        </span>
        {preview && (
          <span data-row-preview className="flex w-full items-center" style={{ gap: 8, paddingLeft: 44, paddingRight: 26, minHeight: 20 }}>
            <span
              className="truncate tabular-nums"
              data-record={preview.record.side}
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: SIDE_COLOR[preview.record.side],
              }}
            >
              {preview.short}
            </span>
            <Dots dots={preview.dots} td={td} />
            <span className="flex-1" />
            {preview.mixed && <MixedChip />}
          </span>
        )}
      </button>
      {open && <PropOpened item={item} id={bodyId} />}
    </div>
  );
}
