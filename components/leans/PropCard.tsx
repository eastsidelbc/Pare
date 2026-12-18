/**
 * PropCard — a saved prop on the game screen (A2b-G2-closed "Props") and the top of
 * the prop detail (B2-prop-lean-over / B2-no-lean). Deep list card (radius 14), 12px
 * padding, 12px gaps:
 *
 *   (RB) Bijan Robinson              YOUR LINE
 *        ATL · @ LV · Rush yds          ▲85.5
 *   [↑ Data leans OVER]  Over in 3 of last 4 · 4 of 6 this season
 *   ● ● ● ○ ● ●   values + weeks
 *   [ LV allows 132.1 rush yds / game    #29 ]
 *   [ Bijan averages 96.0 rush yds, last 4 — ]
 *
 * `children` = extra rows the detail adds (signals, actions). Card tap → detail.
 * Round 03 (2026-12-13): the fantasy tier bars are off every card (`tier` = the old detail page
 * only). Round 04: markets with a checks config (`checks`) get the shared look — "O/U X" when there
 * is no lean, the "Data only" chip (+ "Book X% · Scored in Y%" on yes / no props), the data-points
 * tally, game-log bars + the line in place of the hit dots, and the 4 preview lines in place of the
 * why-stats box. Markets without a config keep today's card.
 * 2026-12-14 (plan docs/plans/2026-12-14-prop-row-arrows.md, mockup "A + weather"): a weather
 * strip on top (pregame fact), the data-points tally becomes an over / under split block under the
 * header (green ▲ % · red ▼ % · bar · caption), row icons on the right.
 */

import type { ReactNode } from 'react';
import Link from 'next/link';
import PositionCircle from '@/components/myteam/PositionCircle';
import { LIST_CARD } from '@/components/myteam/style';
import { TeamAbbr } from '@/components/standings/StandingsRow';
import { allowsText } from '@/lib/leans/copy';
import type { EvaluatedProp, WhyRow } from '@/lib/leans/evaluate';
import { PROP_STAT_LABEL } from '@/lib/leans/format';
import type { PropChecks, Tally } from '@/lib/leans/propChecks';
import type { WeatherFact } from '@/lib/leans/weather';
import { pct } from '@/lib/leans/format';
import { CheckRows } from './CheckRows';
import GameLogBars from './GameLogBars';
import HitDots from './HitDots';
import LeanPill from './LeanPill';
import PropLine from './PropLine';
import { circlePlayer, propHref } from './propLinks';
import TierBars from './TierBars';
import WeatherStrip from './WeatherStrip';
import { Bolded, LABEL9, WhyList } from './ui';

function pillFor(e: EvaluatedProp) {
  const v = e.lean?.verdict ?? 'none';
  if (v === 'over' || v === 'under') return { verdict: v, text: `Data leans ${v.toUpperCase()}` };
  if (v === 'not-enough') return { verdict: v, text: 'Not enough games yet' };
  return { verdict: 'none' as const, text: e.lean ? 'No lean' : 'Checking the data…' };
}

/** "Over in **3 of last 4** · 4 of 6 this season" for the user's side. */
function hitSummary(e: EvaluatedProp): { lead: string; season: string } | null {
  if (!e.lean) return null;
  const { last, season } = e.lean;
  const over = e.prop.side === 'over';
  const lastN = over ? last.over : last.games - last.over;
  const seasonN = over ? season.over : season.games - season.over;
  const word = e.prop.stat === 'anytime_td' ? (over ? 'TD' : 'No TD') : over ? 'Over' : 'Under';
  return { lead: `${word} in **${lastN} of last ${last.games}**`, season: `${seasonN} of ${season.games} this season` };
}

export interface PropBodyProps {
  e: EvaluatedProp;
  why: readonly WhyRow[];
  children?: ReactNode;
  nameHref?: string;
  /** Fantasy tier bars — only today's detail page for markets without a checks config. */
  tier?: boolean;
  /** A checks market's view model (Round 04 look). */
  checks?: PropChecks | null;
  /** Yes / no props: the book's implied chance of "yes" (null = unpriced → hidden). */
  book?: number | null;
  /** Pregame weather / "Indoors" strip on top (null = hidden). */
  weather?: WeatherFact | null;
}

/**
 * The over / under split (data-only + no-lean props), in counts (Round 07 A7): "▲ 5 point over" ·
 * "1 point under ▼" · bar · "6 checks · not tested". Shape + words carry the meaning too (▲ / ▼),
 * never color alone. Not tested, never a lean — the caption says so.
 */
export function TallySplit({ tally }: { tally: Tally }) {
  const down = 100 - tally.upPct;
  return (
    <div data-tally className="flex flex-col" style={{ gap: 6, padding: '10px 10px 9px', borderRadius: 10, background: 'var(--nav-bg)', border: '1px solid var(--hairline)', lineHeight: 'normal' }}>
      {tally.total > 0 && (
        <>
          <div className="flex items-baseline justify-between tabular-nums" style={{ gap: 8, fontSize: 13, fontWeight: 800 }}>
            <span data-split-up style={{ color: 'var(--green)' }}>{tally.upText}</span>
            <span data-split-down style={{ color: 'var(--red)' }}>{tally.downText}</span>
          </div>
          <div aria-hidden className="flex overflow-hidden" style={{ height: 8, gap: 2, borderRadius: 999, background: 'var(--matchup-track)' }}>
            {tally.upPct > 0 && <div style={{ width: `${tally.upPct}%`, background: 'var(--green)' }} />}
            {down > 0 && <div style={{ width: `${down}%`, background: 'var(--red)' }} />}
          </div>
        </>
      )}
      <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: 'var(--subtext)' }}>{tally.text}</p>
    </div>
  );
}

/** The over / under split (no lean only) + the pill / chip row of a checks prop. */
function ChecksTop({ e, checks, book }: { e: EvaluatedProp; checks: PropChecks; book: number | null }) {
  const sum = hitSummary(e);
  const top = checks.top;
  const pill = pillFor(e);
  const record = sum && (
    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>
      <Bolded text={sum.lead} /> · <span style={{ color: 'var(--subtext)' }}>{sum.season}</span>
    </span>
  );
  // TD: the season % is the line on the right ("Scored 85%"), shown once (A10) — the chip row adds only the book's price.
  const td = checks.yes === 'td';
  return (
    <>
      {checks.note && (
        <p data-prop-note style={{ margin: 0, fontSize: 12, fontWeight: 700, color: 'var(--gold-bright)', lineHeight: 'normal' }}>
          {checks.note}
        </p>
      )}
      {checks.tally && <TallySplit tally={checks.tally} />}
      <div className="flex flex-wrap items-center" style={{ gap: 10, lineHeight: 'normal' }}>
        {top.kind === 'data' ? (
          <>
            <span data-data-only className="inline-flex">
              <LeanPill verdict="none" text="Data only" big />
            </span>
            {top.yes ? (
              (book !== null || !td) && (
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--subtext)' }}>
                  {book !== null && (
                    <>
                      Book <b style={{ color: 'var(--text)', fontWeight: 800 }}>{pct(book)}</b>
                      {!td && ' · '}
                    </>
                  )}
                  {!td && <b style={{ color: 'var(--text)', fontWeight: 800 }}>{top.yes.rate}</b>}
                </span>
              )
            ) : (
              record
            )}
          </>
        ) : (
          <>
            <LeanPill verdict={pill.verdict} text={pill.text} big />
            {record}
          </>
        )}
      </div>
    </>
  );
}

export function PropBody({ e, why, children, nameHref, tier = false, checks = null, book = null, weather = null }: PropBodyProps) {
  const { prop } = e;
  const pill = pillFor(e);
  const sum = hitSummary(e);
  const head = (
    <>
        <PositionCircle player={circlePlayer(prop, e.player?.injury ?? null)} />
        <div className="min-w-0 flex-1">
          <div className="truncate" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{prop.playerName}</div>
          <div className="flex items-center whitespace-nowrap" style={{ marginTop: 3, gap: 4, fontSize: 11, fontWeight: 600, color: 'var(--subtext)' }}>
            <TeamAbbr abbr={prop.team} size={11} />
            <span>
              · {prop.home ? 'vs' : '@'} {prop.opp} · {PROP_STAT_LABEL[prop.stat]}
            </span>
          </div>
        </div>
        <div className="flex-none text-right">
          <div style={LABEL9}>{checks?.yes === 'td' ? 'Scored' : 'Line'}</div>
          {checks && !checks.lineText.arrow ? (
            <div data-line-text className="tabular-nums whitespace-nowrap" style={{ marginTop: 2, fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>
              {checks.lineText.text}
            </div>
          ) : (
            <div className="tabular-nums" style={{ marginTop: 2, fontSize: 17, fontWeight: 800, color: 'var(--text)' }}>
              <PropLine side={checks?.lineText.arrow ?? prop.side} line={prop.line} stat={prop.stat} />
            </div>
          )}
        </div>
    </>
  );
  const headStyle = { gap: 10, lineHeight: 'normal' } as const;
  return (
    <>
      {weather && <WeatherStrip fact={weather} />}
      {nameHref ? (
        <Link href={nameHref} className="flex items-center touch-optimized active:opacity-80" style={headStyle}>
          {head}
          {/* Name = the visible text + this hint, so voice control matches what is on screen (axe label-content-name-mismatch). */}
          <span className="sr-only"> — the full matchup</span>
        </Link>
      ) : (
        <div className="flex items-center" style={headStyle}>
          {head}
        </div>
      )}

      {checks ? (
        <ChecksTop e={e} checks={checks} book={book} />
      ) : (
        <div className="flex flex-wrap items-center" style={{ gap: 10, lineHeight: 'normal' }}>
          <LeanPill verdict={pill.verdict} text={pill.text} big />
          {sum && (
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>
              <Bolded text={sum.lead} /> · <span style={{ color: 'var(--subtext)' }}>{sum.season}</span>
            </span>
          )}
        </div>
      )}

      {checks ? <GameLogBars bars={checks.bars} /> : e.lean && e.lean.hits.length > 0 && <HitDots hits={e.lean.hits} side={prop.side} />}

      {tier && <TierBars rating={e.rating} note={allowsText(prop.opp, prop.position, e.rating, e.ratingOf)} />}

      {checks ? <CheckRows rows={checks.preview} words={checks.dirWords} /> : <WhyList rows={why} />}
      {children}
    </>
  );
}

export const PROP_CARD_STYLE = { ...LIST_CARD, padding: 12, gap: 12 } as const;

export default function PropCard({ e, why, checks = null, book = null, weather = null }: { e: EvaluatedProp; why: readonly WhyRow[]; checks?: PropChecks | null; book?: number | null; weather?: WeatherFact | null }) {
  return (
    <Link href={propHref(e.prop.id)} data-prop-card className="flex flex-col touch-optimized active:opacity-90" style={PROP_CARD_STYLE}>
      <PropBody e={e} why={why} checks={checks} book={book} weather={weather} />
    </Link>
  );
}
