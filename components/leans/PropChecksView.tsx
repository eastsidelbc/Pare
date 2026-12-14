/**
 * PropChecksView — /leans/prop/[propId] for markets with a checks config (Round 03: RB
 * receptions; spec docs/plans/leans/mockups/2026-12-13-rb-rec-r4-SPEC.html, design-system §9.5
 * "Prop checks"). Pure render: every number comes from `PropChecks` (lib/leans/propChecks.ts).
 *
 *   left   prop card (header · lean pill + record · hit dots) → Why (the v1 checks; the fantasy
 *          tier tagged "failed Round 02") → "RB receptions checks" (HIM / MATCHUP / WHAT CHANGED,
 *          legend, one-time hint) → split callout
 *   right  {OPP} vs all RBs (season vs last 6) → {OPP} vs each receiver → week by week → folds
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
import { browserStore, HINT_KEY, readFlag, writeFlag } from '@/lib/leans/placeMemory';
import type { InfoText, PropChecks, RowKey } from '@/lib/leans/propChecks';
import type { MatchupData } from '@/lib/leans/matchupData';
import { CheckRow, WatchWord } from './CheckRows';
import ExpandRow from './ExpandRow';
import LeansFooter from './LeansFooter';
import { PROP_CARD_STYLE, PropBody } from './PropCard';
import { playerHref } from './PropDetailView';
import PropHistory from './PropHistory';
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

function Bars({ rows, max }: { rows: ReadonlyArray<{ label: string; value: number; right?: ReactNode; fill: string; strong?: boolean }>; max: number }) {
  return (
    <div className="flex flex-col" style={{ gap: 2 }}>
      {rows.map((r) => (
        <div key={r.label} data-bar={r.label} className="grid items-center tabular-nums" style={{ gridTemplateColumns: '64px minmax(0,1fr) auto', gap: 8, minHeight: 28 }}>
          <span style={{ fontSize: 12, fontWeight: r.strong ? 800 : 600, color: r.strong ? 'var(--gold)' : 'var(--subtext)' }}>{r.label}</span>
          <span aria-hidden className="block overflow-hidden" style={{ height: 10, borderRadius: 'var(--radius-sm)', background: 'var(--matchup-track)' }}>
            <i className="block h-full" style={{ width: `${max > 0 ? Math.max(0, Math.min(100, (r.value / max) * 100)) : 0}%`, borderRadius: 'var(--radius-sm)', background: r.fill }} />
          </span>
          <span className="whitespace-nowrap text-right" style={{ fontSize: 12, fontWeight: 600, color: 'var(--subtext)' }}>
            <b style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>{r.value.toFixed(1)}</b>
            {r.right}
          </span>
        </div>
      ))}
    </div>
  );
}

function Legend() {
  const swatch = (agrees: boolean) => (
    <i
      aria-hidden
      className="inline-block"
      style={{
        width: 18,
        height: 10,
        marginRight: 5,
        verticalAlign: 'middle',
        borderRadius: 'var(--radius-sm)',
        background: 'var(--nav-bg)',
        border: `1px solid ${agrees ? 'var(--green)' : 'var(--hairline)'}`,
        boxShadow: agrees ? 'inset 0 0 0 0.5px var(--green)' : undefined,
      }}
    />
  );
  return (
    <p data-legend className="flex flex-wrap" style={{ gap: '2px 12px', margin: '0 2px', fontSize: 11, fontWeight: 600, color: 'var(--subtext)' }}>
      <span>{swatch(true)}agrees with the lean</span>
      <span>
        <WatchWord /> = points against the lean
      </span>
      <span>{swatch(false)}fact</span>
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
  /** Today's matchup data, for week by week (his weeks). */
  data?: MatchupData | null;
  loading: boolean;
  /** Above the card: the result bar on a graded week. */
  top?: ReactNode;
  /** Container-built folds: player vs defense + team compare. */
  below?: ReactNode;
  /** Start with the hint hidden (tests render without effects). */
  hint?: boolean;
}

export default function PropChecksView({ e, checks, data = null, loading, top = null, below = null, hint }: PropChecksViewProps) {
  const [info, setInfo] = useState<InfoText | null>(null);
  const [tierOpen, setTierOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [hintShown, dismissHint] = useHint();
  const showHint = hint ?? hintShown;
  const { prop } = e;
  const lean = e.lean;
  const first = prop.playerName.split(/\s+/)[0] ?? prop.playerName;
  const open = (key: RowKey) => checks && setInfo(checks.info[key]);

  const left = (
    <>
      {top}
      <div data-prop-detail className="flex flex-col" style={PROP_CARD_STYLE}>
        <PropBody e={e} why={[]} nameHref={playerHref(prop.playerId, prop.gameId)} />
      </div>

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

      <Label>{checks?.title ?? 'Checks'}</Label>
      {checks?.leanSide && <Legend />}
      {checks && showHint && <Hint onClose={dismissHint} />}
      <section data-checks aria-label={checks?.title ?? 'Checks'} className="flex flex-col" style={{ ...CARD, gap: 6 }}>
        {checks ? (
          checks.groups.map((g) => (
            <div key={g.title} data-group={g.title} className="flex flex-col" style={{ gap: 6 }}>
              <h3 style={{ margin: '4px 2px 0', fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--gold-bright)' }}>{g.title}</h3>
              {g.rows.map((r) => (
                <CheckRow key={r.key} label={r.label} value={r.value} state={r.state} onTap={() => open(r.key)} />
              ))}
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

  const oppMax = Math.max(0, ...(checks?.oppBars.map((b) => b.value) ?? []));
  const recvMax = Math.max(0, ...(checks?.receivers.map((b) => b.value) ?? []));
  const right = (
    <>
      {checks && checks.oppBars.length > 0 && (
        <>
          <Label>{checks.oppBarsTitle}</Label>
          <div data-opp-bars style={{ ...CARD, padding: '8px 10px' }} className="flex flex-col">
            <Bars
              max={oppMax}
              rows={checks.oppBars.map((b) => ({
                label: b.label,
                value: b.value,
                fill: b.state === 'agrees' ? 'var(--green)' : 'var(--muted)',
                right: <span style={{ marginLeft: 6 }}>{b.rank}</span>,
              }))}
            />
            <p style={{ ...NOTE, fontSize: 11, marginTop: 4 }}>
              Line is {prop.line} for {first} alone. Ranks are out of {checks.oppBars[0].n} defenses.
            </p>
          </div>
        </>
      )}
      {checks && checks.receivers.length > 0 && (
        <>
          <Label>{checks.receiversTitle}</Label>
          <div data-receivers style={{ ...CARD, padding: '8px 10px' }} className="flex flex-col">
            <Bars max={recvMax} rows={checks.receivers.map((r) => ({ label: r.label, value: r.value, fill: r.mine ? 'var(--gold)' : 'var(--muted)', strong: r.mine }))} />
            <p style={{ ...NOTE, fontSize: 11, marginTop: 4 }}>WR / TE bars = one player in that role. RBs = all backs combined ({first}’s group).</p>
          </div>
        </>
      )}
      {data && (
        <div style={CARD}>
          <PropHistory
            his={data.his}
            defense={data.defense}
            topRb={checks?.topRb ?? null}
            name={prop.playerName}
            opp={prop.opp}
            position={prop.position}
            stat={prop.stat}
            side={prop.side}
            role={data.role}
            bigLabel
          />
        </div>
      )}

      <ExpandRow id="fantasy-tier" title="Fantasy matchup tier" note={TIER_TAG} open={tierOpen} onToggle={() => setTierOpen((v) => !v)}>
        <div className="flex flex-col" style={{ ...CARD, gap: 8 }}>
          <TierBars rating={e.rating} note={allowsText(prop.opp, prop.position, e.rating, e.ratingOf)} />
          <p style={NOTE}>
            PPR fantasy points allowed to {prop.position}s, mostly rushing. In Round 02 it did no better than chance on RB props; the lean still uses it until the next
            test.
          </p>
        </div>
      </ExpandRow>
      {checks && checks.more.length > 0 && (
        <ExpandRow id="more-stats" title="More stats" open={moreOpen} onToggle={() => setMoreOpen((v) => !v)}>
          <div className="flex flex-col" style={{ ...CARD, gap: 6 }}>
            {checks.more.map((r) => (
              <CheckRow key={r.key} label={r.label} value={r.value} state={r.state} onTap={() => open(r.key)} />
            ))}
          </div>
        </ExpandRow>
      )}
      {below}
      <ExpandRow id="how-pare" title="How Pare makes a lean" open={howOpen} onToggle={() => setHowOpen((v) => !v)}>
        <p style={{ ...CARD, ...NOTE }}>
          Pare checks the line three ways: his last 4 games, his whole season, and how many points this defense gives up to his position. It shows a lean only
          when all three point the same way — otherwise “No lean”. Fewer than 4 games played: “Not enough games yet”. The rows above are info only: they
          never change the lean. It’s a read of past data, not a prediction or advice.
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
