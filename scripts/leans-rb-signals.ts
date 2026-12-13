/**
 * Round 02 — RB prop signals: does the fantasy tier help? (prompt docs/plans/leans/prompts/02-rb-signals.md)
 * Research only. Pure logic: lib/leans/research/rbSignals.ts + rbBacktest.ts.
 *
 *   npx vite-node --config vitest.config.ts scripts/leans-rb-signals.ts --fetch 2026
 *       find the last all-final 2026 week (uncached scoreboard checks), fill the cache up to it,
 *       print row counts + coverage only (no results)
 *   npx vite-node --config vitest.config.ts scripts/leans-rb-signals.ts --tune
 *       2024 ONLY → θ per signal × RB market × side → lib/leans/research/rbFrozen.ts + the report's
 *       "Frozen before grading" section. Commit both before --grade.
 *   npx vite-node --config vitest.config.ts scripts/leans-rb-signals.ts --grade <last final 2026 week>
 *       refuses on an uncommitted rbFrozen.ts / report; Parts A–D into the report's results block
 *
 * Data: scripts/leansBacktestData.ts (cached under .cache/leans-backtest/, zero calls on a rerun).
 */
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { mapEspnScoreboard, type EspnScoreboard } from '@/lib/espnScoreboard';
import { buildFeatureRows, type FeatureRow } from '@/lib/leans/backtestV2';
import { LEAN_CONFIG } from '@/lib/leans/config';
import { ratingFor } from '@/lib/leans/evaluate';
import { playedGame, toPlayerGame } from '@/lib/leans/players';
import { propLean, statValue } from '@/lib/leans/propLean';
import { matchupFacts, type PropContext } from '@/lib/leans/propSignals';
import {
  ALL_SIGNALS,
  allSignals,
  B_RULES,
  B_TEXT,
  bEligible,
  disagreement,
  fires,
  gradePartB,
  gradeSignals,
  RB_MARKETS,
  rbRowFeatures,
  rho,
  SIDES,
  tuneAllSignals,
  unitOf,
  v1Mismatches,
  xOf,
  type AnySignal,
  type Line,
  type RbFrozen,
  type SignalGrade,
} from '@/lib/leans/research/rbBacktest';
import { RB_FROZEN } from '@/lib/leans/research/rbFrozen';
import { backfieldShareFact, defVsBackfieldFact, expectedPiece, rbTargetsAllowedFact, RB_CFG, RB_GRIDS, roleChangeWeek, roleChurn, sinceRoleChangeFact } from '@/lib/leans/research/rbSignals';
import { buildRoleBook } from '@/lib/leans/roles';
import { buildPropTables } from '@/lib/leans/tables';
import { buildFpaTable } from '@/lib/myteam/fpa';
import { GRIDS } from '@/lib/leans/backtestV2';
import { loadSeason, type LoadOptions, type SeasonData } from './leansBacktestData';

const args = process.argv.slice(2);
const mode = args.includes('--fetch') ? 'fetch' : args.includes('--tune') ? 'tune' : args.includes('--grade') ? 'grade' : null;
const nums = args.filter((a) => /^\d+$/.test(a)).map(Number);
const TRAIN = 2024;
const SEEN = 2025;
const HOLD = 2026;
const FROZEN_FILE = join(process.cwd(), 'lib', 'leans', 'research', 'rbFrozen.ts');
const REPORT = join(process.cwd(), 'docs', 'plans', 'leans', 'reports', '02-rb-signals.md');
const SITE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
const CORE = 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl';
const START = '<!-- results:start -->';
const END = '<!-- results:end -->';
const ALPHA = 0.05;

// ── formatting ──────────────────────────────────────────────────────────

const pct = (x: number | null | undefined, d = 1) => (x === null || x === undefined ? '—' : `${(x * 100).toFixed(d)}%`);
const sgn = (x: number | null | undefined) => (x === null || x === undefined ? '—' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`);
const num = (x: number | null | undefined, d = 2) => (x === null || x === undefined ? '—' : x.toFixed(d));
const range = (l: Line) => (l.lo === null || l.hi === null ? '—' : `${(l.lo * 100).toFixed(0)}–${(l.hi * 100).toFixed(0)}`);
const passes = (l: Line) => l.p !== null && l.p < ALPHA && (l.roi ?? 0) > 0;
/** "n · W-L · hit (95% range) · ROI · p" in one cell. */
const cell = (l: Line | undefined) => {
  if (!l || l.bets === 0) return '0 bets';
  return `${l.bets} · ${l.wins}-${l.losses} · ${pct(l.hit)} (${range(l)}) · ${sgn(l.roi)} · p ${l.p === null ? '—' : l.p.toFixed(2)}${passes(l) ? ' **✓**' : ''}`;
};
const short = (l: Line | undefined) => (!l || l.bets === 0 ? '—' : `${l.bets} · ${pct(l.hit)} · ${sgn(l.roi)}`);

const round = (x: unknown): unknown =>
  typeof x === 'number' ? Number(x.toPrecision(6)) : Array.isArray(x) ? x.map(round) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, round(v)])) : x;

// ── data ────────────────────────────────────────────────────────────────

async function rowsOf(d: SeasonData): Promise<FeatureRow[]> {
  const rows = buildFeatureRows(
    { season: d.season, props: d.props, lines: d.lines, players: d.players, teamLog: d.teamLog, games: d.games, fpa: buildFpaTable(d.lines, { pts_ppr: 1 }) },
    { features: (ctx) => rbRowFeatures(ctx) },
  );
  return rows.filter((r) => (RB_MARKETS as readonly string[]).includes(r.market));
}

const optsFor = (season: number, maxWeek: number | null): LoadOptions => (season === HOLD ? { maxWeek: maxWeek ?? undefined, unpriced: true } : {});

/** Uncached: is every game of `week` final? (never writes the cache, so an in-progress week can't stick) */
async function weekFinal(season: number, week: number): Promise<boolean> {
  const res = await fetch(`${SITE}/scoreboard?seasontype=2&week=${week}&dates=${season}`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${res.status} scoreboard w${week}`);
  const ms = mapEspnScoreboard((await res.json()) as EspnScoreboard, week);
  return ms.length > 0 && ms.every((m) => m.completed);
}

/** Every game in weeks 1…maxWeek of the cached scoreboards is final (guards --grade). */
function cachedWeeksFinal(season: number, maxWeek: number): boolean {
  for (let w = 1; w <= maxWeek; w++) {
    const f = join(process.cwd(), '.cache', 'leans-backtest', String(season), 'scoreboard', `w${w}.json`);
    if (!existsSync(f)) return false;
    const ms = mapEspnScoreboard(JSON.parse(readFileSync(f, 'utf8')) as EspnScoreboard, w);
    if (ms.length === 0 || !ms.every((m) => m.completed)) return false;
  }
  return true;
}

function coverageLines(rows: readonly FeatureRow[], label: string): string {
  const ids: AnySignal[] = [...ALL_SIGNALS];
  const out = [`${label}: ${rows.length} RB props`];
  for (const m of RB_MARKETS) {
    const mine = rows.filter((r) => r.market === m);
    out.push(`  ${m.padEnd(16)} ${String(mine.length).padStart(4)} · ` + ids.map((id) => `${id} ${pct(mine.length ? mine.filter((r) => xOf(r, id) !== null).length / mine.length : null, 0)}`).join(' '));
  }
  return out.join('\n');
}

// ── --fetch ─────────────────────────────────────────────────────────────

async function fetchHoldout() {
  if (nums[0] !== HOLD) throw new Error(`--fetch ${HOLD}`);
  let last = 0;
  for (let w = 1; w <= 18; w++) {
    if (!(await weekFinal(HOLD, w))) break;
    last = w;
  }
  console.log(`${HOLD}: last all-final week = ${last}`);
  const d = await loadSeason(HOLD, false, { maxWeek: last, unpriced: true });
  console.log(`network calls: ${d.calls} · games ${d.games.length} · props ${d.props.length} · join ${JSON.stringify(d.join)}`);
  const rows = await rowsOf(d);
  console.log(coverageLines(rows, `${HOLD} w1–${last}`));
}

// ── --tune ──────────────────────────────────────────────────────────────

function writeFrozen(frozen: RbFrozen): void {
  const src = readFileSync(FROZEN_FILE, 'utf8');
  const re = /(\/\/ <rb-frozen>\n)[\s\S]*?(\/\/ <\/rb-frozen>)/;
  if (!re.test(src)) throw new Error('no rb-frozen block');
  writeFileSync(FROZEN_FILE, src.replace(re, `$1export const RB_FROZEN: RbFrozen = ${JSON.stringify(frozen, null, 2)};\n$2`));
}

const SIGNAL_TEXT: Readonly<Record<AnySignal, string>> = {
  l4Hits: 'overs in his last 4 − 2',
  seasonHit: 'season over-share − 0.5',
  medianEdge: '(season median − line) ÷ line',
  projEdge: 'P(over) − 0.5 from team volume × his share × his rate × the defense’s rate factor',
  usageTrend: '(last-3 share − season share) ÷ season share (team carries / targets / touches)',
  snapTrend: 'last-3 snap % − season snap %',
  impliedTotal: 'implied team points (open total ÷ 2 − his spread ÷ 2) − his team’s shrunk ppg',
  oppAllow: 'defense’s season rank in this stat allowed per game to RBs (all RBs), −1 least … +1 most',
  oppEff: 'same on efficiency allowed (catch %, yds / target, yds / carry, yds / touch)',
  defVsRole: 'defense’s last ≤ 6 games vs his role (RB1 / RB2): over-share of tonight’s line − 0.5 (needs ≥ 4)',
  similarDef: 'his over-share vs past opponents in tonight’s opponent’s rank bucket − 0.5 (needs ≥ 3)',
  passRate: 'his team’s pass-rate rank scaled (flipped for rush markets)',
  spreadScript: 'rush: −spread (favored +); receiving: +spread (getting points +)',
  fpaTier: 'the v1 PPR points-allowed-to-RBs rank (season), −1 (#1, allows least) … +1',
  defVsBackfield: `**C1** — opponent’s last ${RB_CFG.backfieldWindow} games (≥ ${RB_CFG.backfieldMinGames}): this stat allowed to ALL RBs combined per game, ranked among defenses (#1 = least) → −1 … +1`,
  backfieldShare: `**C2** — his share of his team’s RB volume (rush yds: carries · rec / rec yds: targets · rush + rec: carries + targets), (last ${RB_CFG.recentGames} − season) ÷ season`,
  expectedPiece: `**C1×C2** — C1’s per-game allowance × his share (${RB_CFG.seasonShareWeight} × season + ${1 - RB_CFG.seasonShareWeight} × last ${RB_CFG.recentGames}), (piece − line) ÷ line`,
  rbTargetsAllowed: `**C3** — opponent’s season RB targets allowed per game (≥ ${RB_CFG.minTeamGames} games), ranked → −1 … +1; receiving markets only (null for rush yds)`,
  sinceRoleChange: `**C4** — over-share − 0.5 over his games since his last role change: game i detects a change when mean snap % of games i−2…i differs from games i−5…i−3 by ≥ ${RB_CFG.snapJump * 100} pts; in the latest run of detections the biggest difference wins (ties → later) and the window starts at its i−2; no change (or < 6 games with snaps) → whole season`,
};

function frozenSection(frozen: RbFrozen, train: readonly FeatureRow[], hash: string): string {
  const units = RB_MARKETS.flatMap((m) => SIDES.map((s) => unitOf(m, s)));
  const gridText = (id: AnySignal) => ((id in GRIDS ? GRIDS[id as keyof typeof GRIDS] : RB_GRIDS[id as keyof typeof RB_GRIDS]) as readonly number[]).join(' / ');
  const rows = ALL_SIGNALS.map((id) => `| ${id} | ${SIGNAL_TEXT[id]} | ${gridText(id)} | ${units.map((u) => frozen[id]?.[u] ?? '—').join(' | ')} |`).join('\n');
  return `## Frozen before grading

Written by \`scripts/leans-rb-signals.ts --tune\` from **${TRAIN} only** (${train.length} RB props) and committed before any
${SEEN} / ${HOLD} number was computed. The commit is named at the top of the results below. θ hash \`${hash}\`.

### Data + grading (unchanged from v2)
- Rows: v2 \`buildFeatureRows\` — ESPN book **opening** line + opening price, live lineup cap, played that week, ≥ 4 games
  before it; RB markets \`rec\`, \`rush_yd\`, \`rec_yd\`, \`rush_rec_yd\`. Overs and unders graded separately.
- Strictly past the line wins, on the line pushes; ROI at the book's price (a side the book didn't price isn't bet);
  ${HOLD} feed is unpriced → −110 (break-even 52.38%).
- Seasons: **${TRAIN} tune** · **${SEEN} "seen"** (graded once in Oct v2 — not unseen) · **${HOLD} weeks 1 → last all-final week = clean hold-out**.
- One-sided p = chance of this many wins if the true hit rate were the bets' average break-even (normal approx.).
  Range = Wilson 95% on the hit rate. "Pass" = p < ${ALPHA} and ROI > 0.

### Part A — each signal alone
x > 0 favors the over. A signal bets **over when x ≥ θ, under when x ≤ −θ**; null = sits out. θ per market × side =
the grid value with the best ${TRAIN} ROI among those with ≥ 75 bets (v2's rule); none qualifies → "—" (not graded).
Compared with "always this side" on the props where that signal has a value.

| Signal | x | Grid | ${units.join(' | ')} |
|---|---|---|${units.map(() => '---').join('|')}|
${rows}

### Part B — the fantasy tier head to head (nothing tuned)
Same props for every rule: last 4, season share, a tier rank, oppAllow and C1 all present. v1 checks at the live
\`LEAN_CONFIG.prop\` values: last 4 (over ≥ 3 of 4 · under ≤ 1 of 4), season over-share (≥ 60% · ≤ 40%), tier
(Good / Great = ranks 21–32 → over · Tough / Avoid = ranks 1–12 → under). **oppAllow and C1 vote at the same rank cut**:
x ≥ +${RB_CFG.tierX.toFixed(4)} → over, x ≤ −${RB_CFG.tierX.toFixed(4)} → under (= ranks 1–12 / 21–32 of 32).

${B_RULES.map((r) => `- **${r}** — ${B_TEXT[r]}`).join('\n')}

Plus: Spearman ρ between fpaTier and oppAllow / oppEff / C1 per market; the **disagreement table** = props where the
tier and oppAllow (and the tier and C1) vote opposite ways at that cut — hit % of each side.

### Part C — evidence for the RB1 / RB2 point (descriptive)
roles.ts label going into each week (candidates = who played, the backtest rule; a team's first week has no labels and
is skipped): how often RB1 ↔ RB2 flipped between a player's consecutive played weeks on the same team, how often a label
was gained / lost, how often the RB2 played ≥ 50% of snaps, and how often he out-touched the RB1 (touches = carries + catches).

### Part D — the Corum check
Blake Corum (LAR @ SF), ${HOLD} week 14, receptions line 2.5: every signal's value, the side it points, and whether it
clears its frozen \`rec:RB\` θ. Tables as of week 14 from weeks 1–13; roles from who played LAR's / SF's last game.

### Lottery tickets
Every graded cell with ≥ 1 decided bet is a test (Part A: signal × unit × ${SEEN} / ${HOLD}; Part B: B1–B5 × unit ×
${TRAIN} / ${SEEN} / ${HOLD}; disagreement: tier side per market × season). Expected false passes = ${ALPHA} × tests.
`;
}

async function tune() {
  const d = await loadSeason(TRAIN);
  const train = await rowsOf(d);
  const frozen = round(tuneAllSignals(train)) as RbFrozen;
  writeFrozen(frozen);
  const hash = createHash('sha256').update(JSON.stringify(frozen)).digest('hex').slice(0, 12);
  const head = `# Round 02 — RB prop signals: does the fantasy tier help?

> CC (Claude Code), 2026-12-13. Prompt \`docs/plans/leans/prompts/02-rb-signals.md\`. Branch \`research/rb-signals\`.
> Code: \`scripts/leans-rb-signals.ts\`, \`lib/leans/research/rbSignals.ts\` + \`rbBacktest.ts\` (+ \`rbFrozen.ts\`).
> Research only — no app code, config or UI touched.

`;
  mkdirSync(dirname(REPORT), { recursive: true });
  writeFileSync(REPORT, `${head}${frozenSection(frozen, train, hash)}\n${START}\n_Results pending — \`--grade\` fills this block._\n${END}\n`);
  console.log(coverageLines(train, `${TRAIN}`));
  console.log(`θ hash ${hash} → ${FROZEN_FILE} + ${REPORT}. Commit both before --grade.`);
}

// ── --grade ─────────────────────────────────────────────────────────────

function partATable(by: Map<number, SignalGrade[]>): string {
  const g25 = by.get(SEEN) ?? [];
  const g26 = by.get(HOLD) ?? [];
  const key = (g: SignalGrade) => `${g.signal}|${g.unit}`;
  const m26 = new Map(g26.map((g) => [key(g), g] as const));
  const rows = g25.map((g) => {
    const h = m26.get(key(g));
    return `| ${g.signal} | ${g.unit} | ${g.theta} | ${pct(g.coverage, 0)} / ${pct(h?.coverage, 0)} | ${cell(g.rule)} | ${short(g.blanket)} | ${cell(h?.rule)} | ${short(h?.blanket)} |`;
  });
  return `| Signal | Unit | θ | Coverage ${SEEN} / ${HOLD} | ${SEEN} rule: n · W-L · hit (95%) · ROI · p | ${SEEN} always (same props) | ${HOLD} rule | ${HOLD} always |
|---|---|---|---|---|---|---|---|
${rows.join('\n')}`;
}

async function corum(d: SeasonData, maxWeek: number) {
  const WEEK = 14;
  const LINE = 2.5;
  const map = JSON.parse(readFileSync(join(process.cwd(), '.cache', 'leans-backtest', String(HOLD), 'sleeper', 'players.json'), 'utf8')) as Record<string, { full_name?: string }>;
  const id = Object.entries(map).find(([, p]) => p.full_name === 'Blake Corum')?.[0];
  if (!id) return { text: '_Couldn’t — Blake Corum not in the cached Sleeper map._' };
  const lines = d.lines.filter((l) => l.week < WEEK);
  const mine = lines.filter((l) => l.playerId === id && playedGame(l)).sort((a, b) => a.week - b.week);
  const team = mine.at(-1)?.team ?? 'LAR';
  const opp = 'SF';
  const book = buildRoleBook(lines);
  const lastWeekOf = (t: string) => Math.max(0, ...lines.filter((l) => l.team === t).map((l) => l.week));
  const candidates = (t: string) => lines.filter((l) => l.team === t && l.week === lastWeekOf(t) && playedGame(l)).map((l) => ({ id: l.playerId, position: l.position }));
  const tables = buildPropTables(lines, WEEK, { book, candidates });

  // Week 14 open spread / total (uncached into the shared keys; own cache file).
  let teamLine: number | null = null;
  let total: number | null = null;
  const cacheFile = join(process.cwd(), '.cache', 'leans-backtest', String(HOLD), 'round02', `corum-w${WEEK}.json`);
  try {
    let open: { home: string; homeLine: number | null; total: number | null } | null = existsSync(cacheFile) ? (JSON.parse(readFileSync(cacheFile, 'utf8')) as typeof open) : null;
    if (!open) {
      const board = (await (await fetch(`${SITE}/scoreboard?seasontype=2&week=${WEEK}&dates=${HOLD}`, { signal: AbortSignal.timeout(20_000) })).json()) as EspnScoreboard;
      const m = mapEspnScoreboard(board, WEEK).find((x) => [x.home.abbr, x.away.abbr].includes(opp) && [x.home.abbr, x.away.abbr].includes(team));
      if (m?.espnEventId) {
        const odds = (await (await fetch(`${CORE}/events/${m.espnEventId}/competitions/${m.espnEventId}/odds`, { signal: AbortSignal.timeout(20_000) })).json()) as {
          items?: Array<{ provider?: { name?: string }; details?: string; open?: { total?: { american?: string } }; homeTeamOdds?: { open?: { pointSpread?: { american?: string } } } }>;
        };
        const book0 = (odds.items ?? []).filter((o) => !/live/i.test(o.provider?.name ?? '')).find((o) => o.details);
        const n = (v: string | undefined) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
        open = { home: m.home.abbr, homeLine: n(book0?.homeTeamOdds?.open?.pointSpread?.american), total: n(book0?.open?.total?.american) };
        mkdirSync(dirname(cacheFile), { recursive: true });
        writeFileSync(cacheFile, JSON.stringify(open));
      }
    }
    if (open) {
      teamLine = open.homeLine === null ? null : open.home === team ? open.homeLine : -open.homeLine;
      total = open.total;
    }
  } catch {
    /* no week-14 line → spreadScript / impliedTotal show "no data" */
  }

  const { rating } = ratingFor({ fpa: buildFpaTable(lines, { pts_ppr: 1 }) }, 'RB', opp, WEEK, LEAN_CONFIG.prop.tierWindow);
  const games = mine.map(toPlayerGame);
  const ctx: PropContext = { playerId: id, position: 'RB', team, opp, stat: 'rec', line: LINE, games, tables, teamLog: d.teamLog, teamLine, total, rating };
  const xs = allSignals(ctx);
  const facts = matchupFacts(ctx);
  const v1 = propLean({ games, stat: 'rec', line: LINE, side: 'under', position: 'RB', rating });
  const c1 = defVsBackfieldFact(ctx);
  const c2 = backfieldShareFact(ctx);
  const c3 = rbTargetsAllowedFact(ctx);
  const c4 = sinceRoleChangeFact(ctx);
  const piece = expectedPiece(ctx);
  const recs = games.map((g) => statValue(g, 'rec'));
  const detail: Partial<Record<AnySignal, string>> = {
    l4Hits: `last 4 catches ${recs.slice(-4).join(', ')}`,
    seasonHit: `${recs.filter((v) => v > LINE).length} of ${recs.length} over`,
    medianEdge: `median ${num(facts.median, 1)}`,
    usageTrend: facts.share ? `team target share ${pct(facts.share.season)} → last 3 ${pct(facts.share.recent)}` : '',
    snapTrend: facts.snaps ? `snaps ${pct(facts.snaps.season)} → last 3 ${pct(facts.snaps.recent)}` : '',
    impliedTotal: facts.implied ? `implied ${num(facts.implied.points, 1)} vs ppg ${num(facts.implied.ppg, 1)}` : 'no week-14 line',
    spreadScript: teamLine === null ? 'no week-14 line' : `${team} ${teamLine > 0 ? '+' : ''}${teamLine}`,
    oppAllow: facts.allow ? `SF allows ${num(facts.allow.perGame, 1)} RB rec / game · #${facts.allow.rank} of ${facts.allow.n}` : '',
    oppEff: facts.eff ? `SF RB catch rate ${pct(facts.eff.rate)} · #${facts.eff.rank} of ${facts.eff.n}` : '',
    defVsRole: facts.role ? `${facts.role.role}s vs SF: ${facts.role.overs} of ${facts.role.cells.length} over 2.5` : `role ${tables.roles[id] ?? 'none'} — < 4 cells`,
    similarDef: facts.similar ? `${facts.similar.overs} of ${facts.similar.games.length} over vs ${facts.similar.bucket} defenses` : '',
    passRate: facts.passRate ? `${team} pass rate #${facts.passRate.rank} of ${facts.passRate.n}` : '',
    fpaTier: rating ? `${rating.label} #${rating.rank} (PPR to RBs)` : '',
    defVsBackfield: c1 ? `SF last ${c1.games}: ${num(c1.perGame, 1)} RB rec / game · #${c1.rank} of ${c1.n}` : '',
    backfieldShare: c2 ? `share of LAR RB targets ${pct(c2.season)} → last 3 ${pct(c2.recent)}` : '',
    expectedPiece: piece ? `expected ${num(piece.piece, 2)} rec vs 2.5` : '',
    rbTargetsAllowed: c3 ? `SF ${num(c3.perGame, 1)} RB targets / game · #${c3.rank} of ${c3.n}` : '',
    sinceRoleChange: c4 ? (c4.since === null ? `no role change seen → season: ${c4.overs} of ${c4.games} over` : `since W${c4.since}: ${c4.overs} of ${c4.games} over`) : '',
  };
  const theta = (id2: AnySignal, side: 'over' | 'under') => RB_FROZEN[id2]?.[unitOf('rec:RB', side)];
  const rows = ALL_SIGNALS.map((s) => {
    const x = xs[s];
    const dir = x === null ? '—' : x > 0 ? 'over' : x < 0 ? 'under' : 'neutral';
    const tu = theta(s, 'under');
    const to = theta(s, 'over');
    const clears = x === null ? '—' : [to !== undefined && fires(x, to, 'over') ? `OVER (θ ${to})` : '', tu !== undefined && fires(x, tu, 'under') ? `UNDER (θ ${tu})` : ''].filter(Boolean).join(' ') || `no (θ over ${to ?? '—'} · under ${tu ?? '—'})`;
    return `| ${s} | ${x === null ? 'no data' : num(x, 3)} | ${dir} | ${clears} | ${detail[s] ?? ''} |`;
  });
  return {
    text: `Blake Corum (Sleeper ${id}), ${team} vs ${opp}, ${HOLD} W14, receptions 2.5. Games before W14: ${games.length} (weeks ${games.map((g) => g.week).join(', ')}).
Week-14 open line: ${teamLine === null ? 'not available' : `${team} ${teamLine > 0 ? '+' : ''}${teamLine}, total ${total ?? '—'}`}. v1 verdict on these inputs: **${v1.verdict}** (${v1.signals.map((s) => (s.ok ? '✓' : '✗')).join(' ')}). Data through W${maxWeek}.

| Signal | x | Points | Clears frozen rec:RB θ? | The number |
|---|---|---|---|---|
${rows.join('\n')}`,
  };
}

async function grade() {
  const maxWeek = nums[0];
  if (!maxWeek) throw new Error('usage: --grade <last all-final 2026 week>');
  const dirty = execSync(`git status --porcelain -- "${FROZEN_FILE}" "${REPORT}"`, { encoding: 'utf8' }).trim();
  if (dirty) throw new Error('rbFrozen.ts / the report has uncommitted changes — commit the frozen section first');
  if (Object.keys(RB_FROZEN).length === 0) throw new Error('RB_FROZEN is empty — run --tune first');
  const commit = execSync(`git log -1 --format=%h -- "${FROZEN_FILE}"`, { encoding: 'utf8' }).trim();
  const hash = createHash('sha256').update(JSON.stringify(RB_FROZEN)).digest('hex').slice(0, 12);
  if (!cachedWeeksFinal(HOLD, maxWeek)) throw new Error(`${HOLD} weeks 1–${maxWeek} aren't all final in the cache — run --fetch ${HOLD}`);

  const data = new Map<number, SeasonData>();
  const rows = new Map<number, FeatureRow[]>();
  for (const s of [TRAIN, SEEN, HOLD]) {
    const d = await loadSeason(s, false, optsFor(s, maxWeek));
    data.set(s, d);
    rows.set(s, await rowsOf(d));
  }
  const seasons = [TRAIN, SEEN, HOLD];
  const label = (s: number) => (s === TRAIN ? `${s} (tune)` : s === SEEN ? `${s} (seen)` : `${s} w1–${maxWeek} (hold-out)`);
  let tests = 0;
  const count = (l: Line | undefined) => {
    if (l && l.wins + l.losses > 0) tests += 1;
  };

  // Data summary
  const summary = seasons
    .map((s) => {
      const r = rows.get(s) ?? [];
      const d = data.get(s);
      const td = (d?.props ?? []).filter((p) => p.position === 'RB' && p.stat === 'anytime_td' && p.capped && d?.players.get(p.playerId)?.games.some((g) => g.week === p.week));
      const bE = r.filter(bEligible).length;
      return `| ${label(s)} | ${RB_MARKETS.map((m) => r.filter((x) => x.market === m).length).join(' | ')} | ${bE} | ${td.length} | ${v1Mismatches(r)} |`;
    })
    .join('\n');

  // Part A
  const byA = new Map<number, SignalGrade[]>();
  for (const s of [SEEN, HOLD]) {
    const g = gradeSignals(RB_FROZEN, rows.get(s) ?? []);
    g.forEach((x) => count(x.rule));
    byA.set(s, g);
  }
  const untuned = ALL_SIGNALS.flatMap((id) => RB_MARKETS.flatMap((m) => SIDES.filter((sd) => RB_FROZEN[id]?.[unitOf(m, sd)] === undefined).map((sd) => `${id} ${unitOf(m, sd)}`)));
  const passA = [...byA.entries()].flatMap(([s, g]) => g.filter((x) => passes(x.rule)).map((x) => `${x.signal} ${x.unit} (${s}: ${x.rule.wins}-${x.rule.losses}, ${sgn(x.rule.roi)}, p ${num(x.rule.p, 3)})`));
  const bothA = (byA.get(SEEN) ?? []).filter((g) => {
    const h = (byA.get(HOLD) ?? []).find((x) => x.signal === g.signal && x.unit === g.unit);
    return (g.rule.roi ?? -1) > 0 && (h?.rule.roi ?? -1) > 0 && (g.rule.roi ?? 0) > (g.blanket.roi ?? 0) && (h?.rule.roi ?? 0) > (h?.blanket.roi ?? 0) && g.rule.bets >= 30 && (h?.rule.bets ?? 0) >= 20;
  });

  // Part B
  const byB = new Map(seasons.map((s) => [s, gradePartB(rows.get(s) ?? [])] as const));
  for (const [, m] of byB) for (const [k, l] of m) if (!k.endsWith('|always')) count(l);
  const bTables = RB_MARKETS.flatMap((m) =>
    SIDES.map((side) => {
      const u = unitOf(m, side);
      const body = B_RULES.map((r) => `| ${r} | ${seasons.map((s) => cell(byB.get(s)?.get(`${u}|${r}`))).join(' | ')} |`).join('\n');
      return `#### ${u}\n\n| Rule | ${seasons.map(label).join(' | ')} |\n|---|---|---|---|\n${body}`;
    }),
  ).join('\n\n');
  // Part B pooled over seasons (descriptive, not an extra test)
  const pooledB = RB_MARKETS.flatMap((m) =>
    SIDES.map((side) => {
      const u = unitOf(m, side);
      const cells = B_RULES.map((r) => {
        const ls = seasons.map((s) => byB.get(s)?.get(`${u}|${r}`)).filter((l): l is Line => !!l);
        const w = ls.reduce((a, l) => a + l.wins, 0);
        const l2 = ls.reduce((a, l) => a + l.losses, 0);
        const units = ls.reduce((a, l) => a + (l.roi ?? 0) * l.bets, 0);
        const b = ls.reduce((a, l) => a + l.bets, 0);
        return b === 0 ? '—' : `${w}-${l2} · ${pct(w / Math.max(1, w + l2))} · ${sgn(units / b)}`;
      });
      return `| ${u} | ${cells.join(' | ')} |`;
    }),
  ).join('\n');

  // ρ
  const rhoRows = RB_MARKETS.map((m) => {
    const c = (s: number, b: AnySignal) => {
      const x = rho((rows.get(s) ?? []).filter((r) => r.market === m), 'fpaTier', b);
      return `${num(x.rho)} (${x.n})`;
    };
    return `| ${m} | ${seasons.map((s) => c(s, 'oppAllow')).join(' | ')} | ${seasons.map((s) => c(s, 'oppEff')).join(' | ')} | ${seasons.map((s) => c(s, 'defVsBackfield')).join(' | ')} |`;
  }).join('\n');

  // Disagreement
  const disRows = (['oppAllow', 'c1'] as const).flatMap((other) =>
    RB_MARKETS.flatMap((m) =>
      seasons.map((s) => {
        const d = disagreement((rows.get(s) ?? []).filter((r) => r.market === m), other);
        count(d.tierSide);
        return `| ${other === 'c1' ? 'C1' : 'oppAllow'} | ${m} | ${label(s)} | ${d.opposite} of ${d.both} (${pct(d.both ? d.opposite / d.both : null, 0)}) | ${cell(d.tierSide)} | ${cell(d.otherSide)} |`;
      }),
    ),
  ).join('\n');
  const disPooled = (['oppAllow', 'c1'] as const).flatMap((other) =>
    RB_MARKETS.map((m) => {
      let w = 0;
      let l = 0;
      for (const s of seasons) {
        const d = disagreement((rows.get(s) ?? []).filter((r) => r.market === m), other);
        w += d.tierSide.wins;
        l += d.tierSide.losses;
      }
      return `| ${other === 'c1' ? 'C1' : 'oppAllow'} | ${m} | ${w}-${l} | ${pct(w + l ? w / (w + l) : null)} | ${pct(w + l ? l / (w + l) : null)} |`;
    }),
  ).join('\n');

  // Part C evidence
  const churn = seasons
    .map((s) => {
      const c = roleChurn((data.get(s)?.lines ?? []).filter((l) => s !== HOLD || l.week <= maxWeek));
      return `| ${label(s)} | ${c.changed} of ${c.pairs} (${pct(c.pairs ? c.changed / c.pairs : null, 0)}) | ${c.gainedLost} | ${c.rb2Half} of ${c.rb2} (${pct(c.rb2 ? c.rb2Half / c.rb2 : null, 0)}) | ${c.rb2OutTouched} of ${c.rb2Pairs} (${pct(c.rb2Pairs ? c.rb2OutTouched / c.rb2Pairs : null, 0)}) | ${c.rb1UnderHalf} of ${c.rb1} (${pct(c.rb1 ? c.rb1UnderHalf / c.rb1 : null, 0)}) |`;
    })
    .join('\n');
  const c4Rows = seasons
    .map((s) => {
      const r = rows.get(s) ?? [];
      const d = data.get(s);
      let changed = 0;
      let n = 0;
      for (const x of r) {
        const games = d?.players.get(x.playerId)?.games.filter((g) => g.week < x.week) ?? [];
        n += 1;
        if (roleChangeWeek(games) !== null) changed += 1;
      }
      return `| ${label(s)} | ${changed} of ${n} (${pct(n ? changed / n : null, 0)}) |`;
    })
    .join('\n');

  const dD = data.get(HOLD);
  const partD = dD ? await corum(dD, maxWeek) : { text: '_no 2026 data_' };

  const results = `${START}
## Results

**Frozen section + θ committed at \`${commit}\`** (θ hash \`${hash}\`) before any ${SEEN} / ${HOLD} number was computed.
Generated ${new Date().toISOString().slice(0, 10)} by \`scripts/leans-rb-signals.ts --grade ${maxWeek}\`. ${HOLD} = weeks 1–${maxWeek} (every game final).

### Rows

| Season | rec:RB | rush_yd:RB | rec_yd:RB | rush_rec_yd:RB | Part B props (all 4 markets) | Anytime TD (RB) props, coverage only | B1 ≠ engine's v1 |
|---|---|---|---|---|---|---|---|
${summary}

Anytime TD (RB): priced one way (no "no TD" side) → counted, not graded. "B1 ≠ engine's v1" = rows where the Part B
rebuild of v1 disagrees with the engine's own verdict (must be 0).

### Part A — every signal alone (frozen θ; "always" = same props, i.e. where the signal has a value)

Cell = bets · W-L · hit % (Wilson 95%) · ROI · one-sided p; **✓** = p < ${ALPHA} and ROI > 0.

${partATable(byA)}

Not graded (no θ reached 75 bets on ${TRAIN}): ${untuned.length ? untuned.join(' · ') : 'none'}.

**Passes (p < ${ALPHA}, ROI > 0):** ${passA.length ? passA.join(' · ') : 'none'}.

**Positive ROI and above "always" in BOTH ${SEEN} (≥ 30 bets) and ${HOLD} (≥ 20 bets):** ${bothA.length ? bothA.map((g) => `${g.signal} ${g.unit}`).join(' · ') : 'none'}.

### Part B — the fantasy tier, head to head (same props per market × side)

${bTables}

#### Pooled ${TRAIN}–${HOLD} (descriptive; W-L · hit · ROI)

| Unit | ${B_RULES.join(' | ')} |
|---|---|---|---|---|---|---|
${pooledB}

#### Is the fantasy tier just repeating the stat-specific ranks? (Spearman ρ, n)

| Market | fpaTier ~ oppAllow ${seasons.join(' / ')} | | | fpaTier ~ oppEff | | | fpaTier ~ C1 | | |
|---|---|---|---|---|---|---|---|---|---|
${rhoRows}

#### Disagreement — the tier and the stat-specific rank point opposite ways (the Corum case)

Votes at the tier cut (ranks 1–12 → under, 21–32 → over). Each side's bet graded on those props.

| Other | Market | Season | Opposite of both-voting | Tier's side | Other's side |
|---|---|---|---|---|---|
${disRows}

Pooled ${TRAIN}–${HOLD}:

| Other | Market | Tier's side W-L | Tier side hit | Other side hit |
|---|---|---|---|---|
${disPooled}

### Part C — new signals

Definitions, θ and coverage: Frozen section + Part A rows \`defVsBackfield\` (C1), \`backfieldShare\` (C2),
\`expectedPiece\` (C1×C2), \`rbTargetsAllowed\` (C3), \`sinceRoleChange\` (C4).
No look-ahead: unit test \`lib/leans/__tests__/rbSignals.test.ts\` ("identical with or without games from the prop
week on") — every C signal reads only \`tables\` (weeks before) and his earlier games.

#### Evidence for the RB1 / RB2 point (roles.ts labels, all teams)

| Season | RB1 ↔ RB2 flipped (labeled both weeks) | Gained / lost a label | "RB2" played ≥ 50% of snaps | "RB2" out-touched the RB1 | "RB1" played < 50% of snaps |
|---|---|---|---|---|---|
${churn}

#### C4: how many graded RB props had a role change before them

| Season | Props with a change (rest = whole season = seasonHit) |
|---|---|
${c4Rows}

### Part D — the Corum check

${partD.text}

### Lottery tickets

**${tests} tests** (graded cells with ≥ 1 decided bet). At α = ${ALPHA}, **≈ ${(tests * ALPHA).toFixed(1)} would pass by luck alone**
even if nothing works. Part A passes: ${passA.length}.
${END}`;

  const src = readFileSync(REPORT, 'utf8');
  const re = new RegExp(`${START}[\\s\\S]*?${END}`);
  if (!re.test(src)) throw new Error('no results block in the report');
  writeFileSync(REPORT, src.replace(re, results));
  console.log(results);
  console.log(`→ ${REPORT}`);
}

if (!mode) {
  console.error('usage: scripts/leans-rb-signals.ts --fetch 2026 | --tune | --grade <last final 2026 week>');
  process.exit(1);
}
(mode === 'fetch' ? fetchHoldout() : mode === 'tune' ? tune() : grade()).catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
