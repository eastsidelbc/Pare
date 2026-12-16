/**
 * PropChecksView — /leans/prop/[propId] for markets with a checks config (Round 03 template, Round 04
 * shared look: docs/plans/leans/mockups/2026-12-13-prop-gallery-all-positions.html, design-system
 * §9.5 "Prop checks"). Pure render: every number comes from `PropChecks` (lib/leans/propChecks/).
 *
 *   left   prop card (header · pill / "Data only" chip + record · tally · game-log bars + line) →
 *          Market card (book % · his rate · line move · ladder, explainer) → Why (the v1 checks,
 *          or the "Data only" note) → "<market> checks" (HIM / MATCHUP / WHAT CHANGED, legend,
 *          corner badges, one-time hint) → split callout (lean props)
 *   right  the config's charts (league-average tick) → week by week (his + the defense's) → folds
 *          (fantasy tier · more stats · player vs defense · team compare · how Pare makes a lean)
 *          → footer
 *
 * Two columns once the content is ≥ ~720px wide (`auto-fit` grid, no breakpoints), one on phones.
 * Tap a row → a bottom sheet with what it means. Display only: the lean is still v1.
 */

'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import BottomSheet from '@/components/ui/BottomSheet';
import { LIST_CARD } from '@/components/myteam/style';
import { allowsText } from '@/lib/leans/copy';
import type { EvaluatedProp } from '@/lib/leans/evaluate';
import { HINT_KEY, readFlag, writeFlag } from '@/lib/leans/placeMemory';
import { browserStore } from '@/lib/navigation/place';
import { useViewState } from '@/lib/navigation/viewState';
import type { InfoText, MarketCardData, PropChecks } from '@/lib/leans/propChecks';
import type { WeatherFact } from '@/lib/leans/weather';
import ChecksCharts from './ChecksCharts';
import ChecksWeeks from './ChecksWeeks';
import { CheckRow, CheckStack } from './CheckRows';
import ExpandRow from './ExpandRow';
import LeansFooter from './LeansFooter';
import { PROP_CARD_STYLE, PropBody } from './PropCard';
import { playerHref } from './PropDetailView';
import PropMarketCard from './PropMarketCard';
import TierBars from './TierBars';
import { LABEL11, SignalList, signalsTitle } from './ui';

/** The v1 check that failed Round 02 for RBs (the fantasy tier = the third check). */
const TIER_CHECK = 2;
const TIER_TAG = 'failed Round 02';

const NOTE = { fontSize: 12, fontWeight: 600, lineHeight: 1.45, color: 'var(--subtext)' } as const;
const CARD = { ...LIST_CARD, padding: 10 } as const;

function Label({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between" style={{ gap: 8, margin: '6px 2px 0' }}>
      <h2 style={{ ...LABEL11, margin: 0 }}>{children}</h2>
      {right}
    </div>
  );
}

function Legend({ checks }: { checks: PropChecks }) {
  const mark = (m: string, color: string) => (
    <b aria-hidden style={{ color, fontWeight: 900, marginRight: 4 }}>
      {m}
    </b>
  );
  return (
    <p data-legend className="flex flex-wrap" style={{ gap: '2px 12px', margin: '0 2px', fontSize: 11, fontWeight: 600, color: 'var(--subtext)' }}>
      {checks.leanSide ? (
        <>
          <span>{mark('✓', 'var(--green)')}agrees with the lean</span>
          <span>{mark('⚠', 'var(--subtext)')}watch</span>
        </>
      ) : (
        <>
          <span>{mark('▲', 'var(--green)')}{checks.dirWords.up}</span>
          <span>{mark('▼', 'var(--red)')}{checks.dirWords.down}</span>
        </>
      )}
      <span>plain = fact</span>
    </p>
  );
}

function Hint({ onClose }: { onClose: () => void }) {
  return (
    <div
      data-hint
      className="flex items-center"
      style={{
        gap: 8,
        padding: '0 0 0 10px',
        borderRadius: 'var(--radius-md)',
        border: '1px solid color-mix(in srgb, var(--gold-bright) 35%, transparent)',
        background: 'color-mix(in srgb, var(--gold-bright) 10%, transparent)',
        fontSize: 12,
        fontWeight: 600,
        color: 'var(--text)',
      }}
    >
      <span className="flex-1">Tap any row to see what it means</span>
      <button type="button" onClick={onClose} aria-label="Dismiss hint" className="flex h-11 w-11 flex-none items-center justify-center touch-optimized active:opacity-60" style={{ color: 'var(--subtext)' }}>
        <X size={16} strokeWidth={2.4} aria-hidden />
      </button>
    </div>
  );
}

/** The one-time hint: shown until ✕ (localStorage, versioned); works with storage blocked. */
function useHint(): [boolean, () => void] {
  const [show, setShow] = useState(false);
  useEffect(() => {
    setShow(!readFlag(browserStore('local'), HINT_KEY));
  }, []);
  return [
    show,
    () => {
      setShow(false);
      writeFlag(browserStore('local'), HINT_KEY);
    },
  ];
}

export interface PropChecksViewProps {
  e: EvaluatedProp;
  /** null = still loading (bundle / tables). */
  checks: PropChecks | null;
  /** Market card numbers (null = his line isn't in the feed → hidden). */
  market?: MarketCardData | null;
  /** Pregame weather / "Indoors" strip on top of the card (null = hidden). */
  weather?: WeatherFact | null;
  loading: boolean;
  /** Above the card: the result bar on a graded week. */
  top?: ReactNode;
  /** Container-built folds: player vs defense + team compare. */
  below?: ReactNode;
  /** Start with the hint hidden (tests render without effects). */
  hint?: boolean;
}

export default function PropChecksView({ e, checks, market = null, weather = null, loading, top = null, below = null, hint }: PropChecksViewProps) {
  const [info, setInfo] = useState<InfoText | null>(null);
  // Kept for the session: open rows change the page's height (a tab return lands on the same rows).
  const [tierOpen, setTierOpen] = useViewState(`leans:prop:${e.prop.id}:tier`, false);
  const [moreOpen, setMoreOpen] = useViewState(`leans:prop:${e.prop.id}:more`, false);
  const [howOpen, setHowOpen] = useViewState(`leans:prop:${e.prop.id}:how`, false);
  const [hintShown, dismissHint] = useHint();
  const showHint = hint ?? hintShown;
  const { prop } = e;
  const lean = e.lean;
  const open = (key: string) => checks && setInfo(checks.info[key] ?? null);
  const dataOnly = checks?.mode === 'data';
  const sideWord = checks?.yes ? 'yes' : (checks?.leanSide ?? 'over');

  const left = (
    <>
      {top}
      <div data-prop-detail className="flex flex-col" style={PROP_CARD_STYLE}>
        <PropBody e={e} why={[]} nameHref={playerHref(prop.playerId, prop.gameId)} checks={checks} book={market?.book ?? null} weather={weather} />
      </div>

      {market && <PropMarketCard data={market} sideWord={sideWord} />}

      {dataOnly ? (
        <div data-data-note style={CARD}>
          <p style={{ ...NOTE, color: 'var(--text)' }}>
            <b>Data only.</b> {checks?.dataNote ?? 'Not tested yet.'} Pare shows the numbers and which way each one points, but makes no lean here.
          </p>
        </div>
      ) : (
        <>
      <Label>{lean ? signalsTitle(lean) : 'Why'}</Label>
      <div style={CARD} className="flex flex-col">
        {lean ? (
          <div className="flex flex-col" style={{ gap: 8 }}>
            <SignalList result={lean} title={false} tags={{ [TIER_CHECK]: TIER_TAG }} />
            {lean.verdict === 'none' && <p style={NOTE}>{lean.summary}</p>}
            {lean.verdict === 'not-enough' && (
              <p style={NOTE}>
                {prop.playerName} has played {lean.season.games} game{lean.season.games === 1 ? '' : 's'} so far. Pare checks again after his next game.
              </p>
            )}
          </div>
        ) : (
          <p style={NOTE}>{loading ? 'Checking the data…' : 'No data for this player yet.'}</p>
        )}
      </div>
        </>
      )}

      <Label>{checks?.title ?? 'Checks'}</Label>
      {checks && <Legend checks={checks} />}
      {checks && showHint && <Hint onClose={dismissHint} />}
      <section data-checks aria-label={checks?.title ?? 'Checks'} className="flex flex-col" style={{ ...CARD, gap: 6 }}>
        {checks ? (
          checks.groups.map((g) => (
            <div key={g.title} data-group={g.title} className="flex flex-col" style={{ gap: 8 }}>
              <h3 style={{ margin: '4px 2px 0', fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--gold-bright)' }}>{g.title}</h3>
              <CheckStack>
                {g.rows.map((r, i) => (
                  <CheckRow key={r.key} label={r.label} value={r.value} state={r.state} words={checks.dirWords} onTap={() => open(r.key)} first={i === 0} />
                ))}
              </CheckStack>
            </div>
          ))
        ) : (
          <p style={NOTE}>{loading ? 'Checking the data…' : 'No matchup data for this line yet.'}</p>
        )}
      </section>

      {checks?.split && (
        <div data-split style={{ ...LIST_CARD, padding: 12 }}>
          <b style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>{checks.split.title}</b>
          <p style={{ ...NOTE, marginTop: 4 }}>{checks.split.sentence}</p>
        </div>
      )}
    </>
  );

  const right = (
    <>
      {checks && <ChecksCharts charts={checks.charts} />}
      {checks && (
        <div style={CARD}>
          <ChecksWeeks checks={checks} name={prop.playerName} opp={prop.opp} />
        </div>
      )}

      <ExpandRow id="fantasy-tier" title="Fantasy matchup tier" note={TIER_TAG} open={tierOpen} onToggle={() => setTierOpen(!tierOpen)}>
        <div className="flex flex-col" style={{ ...CARD, gap: 8 }}>
          <TierBars rating={e.rating} note={allowsText(prop.opp, prop.position, e.rating, e.ratingOf)} />
          <p style={NOTE}>
            PPR fantasy points allowed to {prop.position}s, mostly rushing. In Round 02 it did no better than chance on RB props; the lean still uses it until the next
            test.
          </p>
        </div>
      </ExpandRow>
      {checks && checks.more.length > 0 && (
        <ExpandRow id="more-stats" title="More stats" open={moreOpen} onToggle={() => setMoreOpen(!moreOpen)}>
          <div className="flex flex-col" style={CARD}>
            <CheckStack>
              {checks.more.map((r, i) => (
                <CheckRow key={r.key} label={r.label} value={r.value} state={r.state} words={checks.dirWords} onTap={() => open(r.key)} first={i === 0} />
              ))}
            </CheckStack>
          </div>
        </ExpandRow>
      )}
      {below}
      <ExpandRow id="how-pare" title="How Pare makes a lean" open={howOpen} onToggle={() => setHowOpen(!howOpen)}>
        <p style={{ ...CARD, ...NOTE }}>
          Pare checks the line three ways: his last 4 games, his whole season, and how many points this defense gives up to his position. It shows a lean only
          when all three point the same way — otherwise “No lean”. Fewer than 4 games played: “Not enough games yet”. The rows above are info only: they
          never change the lean. Data points count one vote per idea, facts don’t count, and the tally is not tested yet.
          {checks?.howNote ? ` ${checks.howNote}` : ''} It’s a read of past data, not a prediction or advice.
        </p>
      </ExpandRow>
      <LeansFooter />
    </>
  );

  return (
    <div
      data-prop-checks-view
      className="grid items-start"
      style={{ padding: '2px 12px 0', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 354px), 1fr))' }}
    >
      <div className="flex min-w-0 flex-col" style={{ gap: 8 }}>
        {left}
      </div>
      <div className="flex min-w-0 flex-col" style={{ gap: 8 }}>
        {right}
      </div>
      <BottomSheet open={info !== null} onClose={() => setInfo(null)} label={info?.title ?? 'What it means'} style={{ padding: '10px 16px calc(16px + env(safe-area-inset-bottom))' }}>
        {info && (
          <div className="flex flex-col" style={{ gap: 10, paddingTop: 8 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: 'var(--gold-bright)' }}>{info.title}</h3>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 600, lineHeight: 1.5, color: 'var(--text)' }}>{info.text}</p>
            <button
              type="button"
              onClick={() => setInfo(null)}
              className="touch-optimized active:opacity-70"
              style={{ minHeight: 44, borderRadius: 'var(--radius-md)', border: '1px solid var(--frame-mid)', background: 'var(--card-deep-a)', fontSize: 13, fontWeight: 800, color: 'var(--text)' }}
            >
              Got it
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
