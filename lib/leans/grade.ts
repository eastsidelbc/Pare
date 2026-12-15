/**
 * Grading (pure, client-safe) — results on past weeks (plan docs/plans/2026-12-03-leans-results.md)
 * and the backtest's bet grading (moved here from backtest.ts so the app can use it without the
 * formula libraries).
 *
 * Props are graded on the line the row shows (the opener once the game started, the same line
 * the measured record uses) once the player's stats are in the bundle: the week being played game
 * by game (`live`, about 30–40 min after a final, plan docs/plans/2026-12-15-props-grade-on-final.md),
 * then re-graded on the completed lines (`completedWeeks`) after the Tuesday flip. No game that
 * week = DNP (a book voids it). Game leans are graded on the final score against the scoreboard's lines.
 */

import type { Matchup } from '@/lib/schedule';
import type { EvaluatedProp } from './evaluate';
import { lineFor, type GameLeans } from './gameLean';
import { effectiveLine, statValue } from './propLean';
import type { LiveWeek, PlayerGame, PropSide } from './types';

export type Outcome = 'win' | 'loss' | 'push';

/** Over/under bet on a line: strictly past the line wins, on it pushes. */
export function gradeOverUnder(dir: 'over' | 'under', line: number, actual: number): Outcome {
  if (actual === line) return 'push';
  return (actual > line) === (dir === 'over') ? 'win' : 'loss';
}

/** Spread bet: the side's margin plus its line (−3 = gives 3). */
export function gradeCover(sideMargin: number, sideLine: number): Outcome {
  const v = sideMargin + sideLine;
  return v > 0 ? 'win' : v < 0 ? 'loss' : 'push';
}

/** Moneyline bet: a tie refunds. */
export function gradeMoneyline(sideMargin: number): Outcome {
  return sideMargin > 0 ? 'win' : sideMargin < 0 ? 'loss' : 'push';
}

// ── Results shown in the app ────────────────────────────────────────────

export type ResultKind = 'hit' | 'miss' | 'push' | 'dnp';

const KIND: Readonly<Record<Outcome, 'hit' | 'miss' | 'push'>> = { win: 'hit', loss: 'miss', push: 'push' };

export interface PropResult {
  kind: ResultKind;
  /** The stat he put up (TDs for anytime TD); null = didn't play. */
  actual: number | null;
}

/**
 * A prop's result on the side shown, or null while it can't be graded (no player, or his game's
 * stats aren't in yet). `statWeeks` = the bundle's `completedWeeks`; `live` = the week being played,
 * its settled teams only (a settled team's player with no line = DNP).
 */
export function gradeProp(e: Pick<EvaluatedProp, 'prop' | 'player'>, side: PropSide, statWeeks: readonly number[], live?: LiveWeek): PropResult | null {
  const { prop, player } = e;
  if (!player) return null;
  let game: PlayerGame | undefined;
  if (statWeeks.includes(prop.week)) game = player.games.find((g) => g.week === prop.week);
  else if (live && prop.week === live.week && live.teams.includes(player.team)) game = live.games[player.id];
  else return null;
  if (!game) return { kind: 'dnp', actual: null };
  const actual = statValue(game, prop.stat);
  return { kind: KIND[gradeOverUnder(side, effectiveLine(prop.stat, prop.line), actual)], actual };
}

export type GameLine = 'total' | 'spread' | 'moneyline';

export interface GameLeanResult {
  line: GameLine;
  kind: 'hit' | 'miss' | 'push';
  /** "51" (final total) · "won by 3" / "lost by 4" / "tied" (the lean side's margin). */
  text: string;
}

/** "won by 3" / "lost by 4" / "tied". */
export function marginText(margin: number): string {
  if (margin > 0) return `won by ${margin}`;
  if (margin < 0) return `lost by ${-margin}`;
  return 'tied';
}

/** Every line of a FINAL game that leans, graded (total → spread → moneyline). Not final → []. */
export function gradeGameLeans(m: Pick<Matchup, 'state' | 'awayScore' | 'homeScore' | 'odds' | 'away' | 'home'>, leans: GameLeans): GameLeanResult[] {
  if (m.state !== 'post' || m.awayScore == null || m.homeScore == null) return [];
  const a = m.awayScore;
  const h = m.homeScore;
  const out: GameLeanResult[] = [];
  const total = m.odds?.overUnder;
  if ((leans.total.verdict === 'over' || leans.total.verdict === 'under') && total != null) {
    out.push({ line: 'total', kind: KIND[gradeOverUnder(leans.total.verdict, total, a + h)], text: String(a + h) });
  }
  const marginOf = (side: 'away' | 'home') => (side === 'away' ? a - h : h - a);
  if (leans.spread.verdict === 'side' && leans.spread.side) {
    const side = leans.spread.side;
    const margin = marginOf(side);
    out.push({ line: 'spread', kind: KIND[gradeCover(margin, lineFor(side, m.away.abbr, m.home.abbr, m.odds?.spreadLine ?? null))], text: marginText(margin) });
  }
  if (leans.moneyline.verdict === 'side' && leans.moneyline.side) {
    const margin = marginOf(leans.moneyline.side);
    out.push({ line: 'moneyline', kind: KIND[gradeMoneyline(margin)], text: marginText(margin) });
  }
  return out;
}

export interface WeekRecord {
  props: { hit: number; miss: number; push: number; dnp: number; graded: number };
  games: { hit: number; miss: number; push: number; graded: number };
}

/** The week's results: props (null = not graded yet) and every graded game lean. */
export function weekRecord(props: ReadonlyArray<PropResult | null>, games: readonly GameLeanResult[]): WeekRecord {
  const rec: WeekRecord = { props: { hit: 0, miss: 0, push: 0, dnp: 0, graded: 0 }, games: { hit: 0, miss: 0, push: 0, graded: 0 } };
  for (const r of props) {
    if (!r) continue;
    rec.props[r.kind] += 1;
    rec.props.graded += 1;
  }
  for (const r of games) {
    rec.games[r.kind] += 1;
    rec.games.graded += 1;
  }
  return rec;
}
