/**
 * GameView — the Leans game screen body (G2: A2b-G2-closed / -open, B2-game-line-lean,
 * B2-empty), pure. Order (DECISIONS §4):
 *
 *   FALCONS            RAIDERS       ← MatchupHero (wordmarks, NOT tappable here)
 *   Sun, Oct 25 · 3:05 PM · CBS
 *   ( ⇄ Compare these teams ▾ )      ← glass button; opens Offense + Defense in place
 *   [ Game lines ]                   ← Neon Frame card, rows open in place
 *   MARKET ───────                   ← line movement, no-vig win chance, key numbers, weather (B1)
 *   PARE LEANS ───────               ← tested leans only (gold-edged rows); hidden when none
 *   LIKELY TO SCORE · NOT TESTED ──  ← anytime TDs at 60%+ · 4 of last 6 · 8+ games; hidden when none
 *   PROPS ───────                    ← ( QB | RB | WR | TE | TD ) sticky under the title bar; TD: long
 *   footer                             shots behind "Show N long shots" (Round 07 B2, lib/leans/gameProps.ts)
 *
 * Every prop is a `PropRow` that opens in place. The tab, the open rows and the long-shots toggle
 * are kept for the session by the container, so Back from a full prop page lands on the same rows.
 */

import { useRef, useState, type ReactNode } from 'react';
import { ChevronDown, GitCompareArrows } from 'lucide-react';
import MatchupHero from '@/components/compare/MatchupHero';
import { LIST_CARD } from '@/components/myteam/style';
import { groupGameProps, type PropTab } from '@/lib/leans/gameProps';
import type { GameLeans, LeagueForm } from '@/lib/leans/gameLean';
import type { GameMarket } from '@/lib/leans/market';
import { weatherFact } from '@/lib/leans/weather';
import { formatKickoff, type Matchup } from '@/lib/schedule';
import { getMatchupPalettes } from '@/lib/teamColors';
import GameLinesCard, { type LineKind } from './GameLinesCard';
import LeansFooter from './LeansFooter';
import MarketCard from './MarketCard';
import PropRow, { type PropRowItem } from './PropRow';
import WeatherStrip from './WeatherStrip';
import { LeansLabel } from './ui';

const noop = () => {};

export function kickoffLine(m: Matchup): string {
  const date = m.kickoff.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const parts = [date, formatKickoff(m.kickoff).time];
  if (m.state === 'in') parts[1] = m.statusDetail || 'Live';
  if (m.state === 'post') parts[1] = 'Final';
  // Upper-case like Home's card label (ESPN sends "Fox", "CBS", "Prime").
  if (m.network && m.state === 'pre') parts.push(m.network.toUpperCase());
  return parts.join(' · ');
}

export interface GameViewProps {
  matchup: Matchup;
  leans: GameLeans | null;
  league: LeagueForm | null;
  openLine: LineKind | null;
  onToggleLine: (k: LineKind) => void;
  statsOpen: boolean;
  onToggleStats: () => void;
  /** The inline Compare pane (container-built; shown while `statsOpen`). */
  compare: ReactNode;
  /** This game's props from the book feed. Out / IR players are dropped here (groupGameProps). */
  props: ReadonlyArray<PropRowItem>;
  propsState?: 'loading' | 'ready' | 'error';
  /** Market facts (lib/leans/market.ts); the card hides while null. */
  market?: GameMarket | null;
  /** The props tab, open rows (`section:propId`) and long-shots toggle — controlled by the container when given (Back restores them). */
  tab?: PropTab | null;
  onTab?: (t: PropTab) => void;
  openRows?: readonly string[];
  onOpenRows?: (ids: string[]) => void;
  longShots?: boolean;
  onLongShots?: (v: boolean) => void;
}

/** Section header that never wraps at 320px: the title stays whole, the note truncates with "…". */
function Section({ title, note, id }: { title: string; note?: string; id?: string }) {
  return (
    <LeansLabel style={{ margin: '8px 4px -2px' }} note={note}>
      <span id={id}>{title}</span>
    </LeansLabel>
  );
}

/** QB · RB · WR · TE · TD with counts, sticky under the title bar (`--header-h`). */
function PropTabs({ tabs, active, onPick }: { tabs: ReadonlyArray<{ tab: PropTab; count: number }>; active: PropTab; onPick: (t: PropTab) => void }) {
  return (
    <div
      data-prop-tabs
      role="group"
      aria-label="Props by position"
      className="sticky z-10 flex"
      style={{
        top: 'var(--header-h, 0px)',
        margin: '0 -12px',
        padding: '6px 16px',
        gap: 6,
        background: 'var(--bg-deep)',
        borderBottom: '1px solid var(--hairline)',
      }}
    >
      {tabs.map(({ tab, count }) => {
        const on = tab === active;
        return (
          <button
            key={tab}
            type="button"
            aria-pressed={on}
            data-prop-tab={tab}
            onClick={() => onPick(tab)}
            className="pare-hit44 touch-optimized inline-flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full active:opacity-70"
            style={{
              height: 32,
              gap: 4,
              padding: '0 6px',
              fontSize: 12,
              fontWeight: on ? 800 : 600,
              color: on ? 'var(--gold-bright)' : 'var(--subtext)',
              background: on ? 'color-mix(in srgb, var(--gold-bright) 8%, var(--nav-bg))' : 'var(--nav-bg)',
              border: on ? '1.5px solid var(--gold-bright)' : '1px solid var(--glass-edge)',
            }}
          >
            <span>{tab}</span>
            <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 700 }}>
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function GameView({
  matchup,
  leans,
  league,
  openLine,
  onToggleLine,
  statsOpen,
  onToggleStats,
  compare,
  props: bookProps,
  propsState = 'ready',
  market = null,
  tab: tabProp,
  onTab,
  openRows: openProp,
  onOpenRows,
  longShots: longProp,
  onLongShots,
}: GameViewProps) {
  const weather = weatherFact(market, matchup.state !== 'pre');
  const { a, b } = getMatchupPalettes(matchup.away.name, matchup.home.name);
  // A player who is Out / on IR won't play: none of his lines are shown (same rule as the list board).
  const groups = groupGameProps(bookProps);
  const [ownTab, setOwnTab] = useState<PropTab | null>(null);
  const [ownOpen, setOwnOpen] = useState<string[]>([]);
  const [ownLong, setOwnLong] = useState(false);
  const picked = tabProp !== undefined ? tabProp : ownTab;
  const tab = groups.tabs.find((t) => t.tab === picked) ?? groups.tabs.find((t) => t.tab === groups.defaultTab) ?? null;
  const openRows = openProp ?? ownOpen;
  const setOpenRows = onOpenRows ?? setOwnOpen;
  const longShots = longProp ?? ownLong;
  const setLongShots = onLongShots ?? setOwnLong;
  const listRef = useRef<HTMLDivElement>(null);

  const toggle = (key: string) => setOpenRows(openRows.includes(key) ? openRows.filter((k) => k !== key) : [...openRows, key]);
  const row = (section: string, item: PropRowItem, extra?: { gold?: boolean; likely?: boolean }) => {
    const key = `${section}:${item.e.prop.id}`;
    return <PropRow key={key} item={item} open={openRows.includes(key)} onToggle={() => toggle(key)} {...extra} />;
  };
  const pickTab = (t: PropTab) => {
    (onTab ?? setOwnTab)(t);
    // Scrolled past the tabs (they're stuck on top) → the new list starts right under them.
    const el = listRef.current;
    const bar = el?.previousElementSibling;
    if (el && bar && el.getBoundingClientRect().top < bar.getBoundingClientRect().bottom) {
      window.scrollTo({
        top: window.scrollY + el.getBoundingClientRect().top - bar.getBoundingClientRect().bottom,
      });
    }
  };
  return (
    <div className="flex flex-col" style={{ padding: '2px 12px 0', gap: 8 }}>
      <MatchupHero
        teamA={matchup.away.name}
        teamB={matchup.home.name}
        teamARecord={matchup.awayRecord}
        teamBRecord={matchup.homeRecord}
        paletteA={a}
        paletteB={b}
        allTeams={[]}
        onTeamAChange={noop}
        onTeamBChange={noop}
        size="lg"
        interactive={false}
      />
      <div className="text-center tabular-nums" style={{ marginTop: -4, fontSize: 11, fontWeight: 600, color: 'var(--subtext)', lineHeight: 'normal' }}>
        {kickoffLine(matchup)}
      </div>
      <div className="flex justify-center" style={{ marginTop: -2 }}>
        <button
          type="button"
          onClick={onToggleStats}
          aria-expanded={statsOpen}
          className="inline-flex items-center rounded-full touch-optimized active:opacity-70"
          style={{
            height: 36,
            padding: '0 14px',
            gap: 6,
            background: 'var(--nav-bg)',
            border: '1px solid var(--glass-edge)',
            color: 'var(--gold-bright)',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <GitCompareArrows size={15} strokeWidth={2.2} aria-hidden />
          {statsOpen ? 'Hide team stats' : 'Compare these teams'}
          <ChevronDown size={14} strokeWidth={2.6} aria-hidden style={{ transition: 'transform .18s ease', transform: statsOpen ? 'rotate(180deg)' : 'none' }} />
        </button>
      </div>

      {statsOpen && <div data-team-stats style={{ margin: '0 -12px' }}>{compare}</div>}

      {weather && <WeatherStrip fact={weather} framed />}
      <GameLinesCard matchup={matchup} leans={leans} league={league} open={openLine} onToggle={onToggleLine} />
      <MarketCard market={market} matchup={matchup} />

      {groups.leans.length > 0 && (
        <>
          <Section title="Pare Leans" note="Tested · an edge, can still miss" />
          <div data-section="leans" className="flex flex-col" style={{ padding: '0 4px', gap: 8 }}>
            {groups.leans.map((x) => row('lean', x, { gold: true }))}
          </div>
        </>
      )}

      {groups.likely.length > 0 && (
        <>
          <Section title="Likely to score · not tested" note="60%+ · 4 of last 6" />
          <div data-section="likely" className="flex flex-col" style={{ padding: '0 4px', gap: 8 }}>
            {groups.likely.map((x) => row('likely', x, { likely: true }))}
          </div>
        </>
      )}

      {/* PROPS hides only when every prop is a lean (all shown above); with no props it keeps the loading / error / empty card. */}
      {(tab || groups.leans.length === 0) && (
        <>
          <Section title="Props" note={tab ? 'by position · both teams' : undefined} id="props" />
          {tab && <PropTabs tabs={groups.tabs} active={tab.tab} onPick={pickTab} />}
          <div ref={listRef} data-section="props" className="flex flex-col" style={{ padding: '0 4px', gap: 8 }}>
            {tab && tab.items.map((x) => row('tab', x))}
            {tab && tab.longShots.length > 0 && (
              <button
                type="button"
                onClick={() => setLongShots(!longShots)}
                aria-expanded={longShots}
                data-long-shots
                className="flex items-center justify-center touch-optimized active:opacity-70"
                style={{
                  ...LIST_CARD,
                  minHeight: 44,
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--gold-bright)',
                }}
              >
                {longShots ? 'Hide long shots' : `Show ${tab.longShots.length} long shot${tab.longShots.length === 1 ? '' : 's'}`}
                <ChevronDown size={14} strokeWidth={2.6} aria-hidden style={{ transform: longShots ? 'rotate(180deg)' : 'none' }} />
              </button>
            )}
            {tab && longShots && tab.longShots.map((x) => row('tab', x))}
            {!tab && (
              <div
                data-props-empty
                className="flex flex-col items-center text-center"
                style={{
                  ...LIST_CARD,
                  padding: '18px 16px',
                  gap: 8,
                  lineHeight: 'normal',
                }}
              >
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 800,
                    color: 'var(--text)',
                  }}
                >
                  {propsState === 'loading' ? 'Checking prop lines…' : propsState === 'error' ? 'Prop lines didn’t load' : 'No prop lines yet'}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--subtext)',
                    lineHeight: 1.45,
                  }}
                >
                  {propsState === 'error'
                    ? 'Leave and reopen this game in a moment to try again.'
                    : 'Lines show up here once books post them — usually a few days before kickoff. Pare checks each one against every game this season.'}
                </span>
              </div>
            )}
          </div>
        </>
      )}
      <LeansFooter />
    </div>
  );
}
