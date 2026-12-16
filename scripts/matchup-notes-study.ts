/**
 * Matchup Notes blind study (Week 14, 2026). Pre-registered: pick + claims are written and
 * hashed BEFORE any Week 14 result is fetched.
 *
 *   npx vite-node --config vitest.config.ts scripts/matchup-notes-study.ts lvm      # task C: DET @ MIN live (pare.gg)
 *   npx vite-node --config vitest.config.ts scripts/matchup-notes-study.ts prereg   # task D: weeks 1–13 only, writes + hashes the pre-registration
 *   npx vite-node --config vitest.config.ts scripts/matchup-notes-study.ts grade    # task E: AFTER Kobe approves — opens Week 14 box scores
 *
 * ESPN responses cache under .cache/matchup-notes/<season>/ (gitignored). Run from Kobe's machine.
 * prereg never fetches a Week 14 box score, and keeps only team ids from the Week 14 scoreboard.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseGameBox, toTeamGameLines, type EspnSummaryResponse, type TeamGameLine } from '@/lib/espnBoxscore';
import { baseRate, controlClaims, evaluateClaim, wilson, type WeekGame } from '@/lib/matchupNotes/claims';
import { LEAN_CONFIG } from '@/lib/leans/config';
import { MATCHUP_NOTES_CONFIG as C } from '@/lib/matchupNotes/config';
import { buildTables, scoreMatchup, type LeagueRows, type MatchupNote, type MatchupNotesResult } from '@/lib/matchupNotes/notes';
import { buildLast4RowsThrough, buildSeasonRows } from '@/lib/matchupNotes/seasonRows';
import { NFL_TEAMS } from '@/lib/teams';
import type { TeamStats } from '@/lib/types';

const SEASON = 2026;
const STUDY_WEEK = 14;
const PRE_WEEK = STUDY_WEEK - 1;
const SITE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
const ROOT = join(process.cwd(), '.cache', 'matchup-notes', String(SEASON));
const OUT_DIR = join(process.cwd(), 'docs', 'devnotes', 'matchup-notes-study');
const PREREG = join(process.cwd(), 'docs', 'devnotes', 'matchup-notes-study-preregistration.md');
const PREREG_JSON = join(OUT_DIR, 'w14-pregame.json');
const HASH_LOG = join(OUT_DIR, 'prereg-hash.log');
const RESULTS_JSON = join(OUT_DIR, 'w14-results.json');

// ── cached fetch ──────────────────────────────────────────────────────────────

let active = 0;
const queue: Array<() => void> = [];
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= 4) await new Promise<void>((r) => queue.push(r));
  active += 1;
  try {
    return await fn();
  } finally {
    active -= 1;
    queue.shift()?.();
  }
}

async function getJson<T>(url: string, cacheFile: string | null): Promise<T> {
  if (cacheFile && existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, 'utf8')) as T;
  const data = await slot(async () => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (res.ok) return (await res.json()) as T;
      if (attempt >= 3) throw new Error(`HTTP ${res.status} ${url}`);
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  });
  if (cacheFile) {
    mkdirSync(dirname(cacheFile), { recursive: true });
    writeFileSync(cacheFile, JSON.stringify(data));
  }
  return data;
}

interface SbEvent {
  id?: string;
  date?: string;
  competitions?: Array<{
    status?: { type?: { name?: string } };
    competitors?: Array<{ homeAway?: string; team?: { id?: string } }>;
  }>;
}

const idToTeam = new Map(NFL_TEAMS.map((t) => [String(t.espnId), t]));

/** Weeks ≤ PRE_WEEK only: final event ids (scores here are pre-game history, fine to read). */
async function finalEventIds(week: number): Promise<string[]> {
  if (week > PRE_WEEK && process.argv[2] !== 'grade') throw new Error(`blind guard: week ${week} scoreboard read before grading`);
  const sb = await getJson<{ events?: SbEvent[] }>(`${SITE}/scoreboard?seasontype=2&week=${week}&dates=${SEASON}`, join(ROOT, 'scoreboard', `w${week}.json`));
  return (sb.events ?? []).filter((e) => e.competitions?.[0]?.status?.type?.name === 'STATUS_FINAL' && e.id).map((e) => e.id as string);
}

/** Study-week schedule: event id + team names ONLY (scores / status never kept or printed). */
async function studySchedule(): Promise<Array<{ eventId: string; date: string; away: string; home: string }>> {
  const file = join(ROOT, `w${STUDY_WEEK}-schedule-no-scores.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const sb = await getJson<{ events?: SbEvent[] }>(`${SITE}/scoreboard?seasontype=2&week=${STUDY_WEEK}&dates=${SEASON}`, null);
  const games = (sb.events ?? []).flatMap((e) => {
    const cs = e.competitions?.[0]?.competitors ?? [];
    const away = idToTeam.get(String(cs.find((c) => c.homeAway === 'away')?.team?.id));
    const home = idToTeam.get(String(cs.find((c) => c.homeAway === 'home')?.team?.id));
    return e.id && away && home ? [{ eventId: e.id, date: e.date ?? '', away: away.name, home: home.name }] : [];
  });
  mkdirSync(ROOT, { recursive: true });
  writeFileSync(file, JSON.stringify(games, null, 1));
  return games;
}

async function gameLines(weeks: readonly number[]): Promise<TeamGameLine[]> {
  const events = (await Promise.all(weeks.map(async (week) => (await finalEventIds(week)).map((eventId) => ({ week, eventId }))))).flat();
  const games = await Promise.all(
    events.map(async ({ week, eventId }) => {
      const data = await getJson<EspnSummaryResponse>(`${SITE}/summary?event=${eventId}`, join(ROOT, 'summary', `${eventId}.json`));
      return { week, eventId, teams: parseGameBox(data).teams };
    }),
  );
  const idToAbbr = new Map(NFL_TEAMS.map((t) => [String(t.espnId), t.abbr]));
  return toTeamGameLines(games, idToAbbr);
}

// ── helpers ───────────────────────────────────────────────────────────────────

const f3 = (n: number) => n.toFixed(3);
const pctS = (n: number) => `${Math.round(n * 100)}%`;
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const short = (team: string) => NFL_TEAMS.find((t) => t.name === team)?.abbr ?? team;

interface PreGameDump {
  generatedAt: string;
  league: { offense: TeamStats[]; defense: TeamStats[]; last4: { offense: TeamStats[]; defense: TeamStats[] } };
  games: Array<{ eventId: string; date: string; result: MatchupNotesResult }>;
  picks: Array<{ rule: string; eventId: string }>;
}

function noteLine(n: MatchupNote, i: number): string {
  return `${i + 1}. **${f3(n.score)}** ${n.belowCutoff ? '(below cutoff) ' : ''}· ${n.kind} · family \`${n.family}\` · ${n.text}\n   - Claim: ${n.claim?.text ?? 'none (untestable)'}`;
}

// ── task C ────────────────────────────────────────────────────────────────────

async function lvm(): Promise<void> {
  const [o, d, l] = await Promise.all(
    ['offense', 'defense', 'last4'].map((p) => getJson<Record<string, unknown>>(`https://pare.gg/api/nfl-2025/${p}`, null)),
  );
  const league: LeagueRows = {
    offense: o.rows as TeamStats[],
    defense: d.rows as TeamStats[],
    last4: { offense: l.offense as TeamStats[], defense: l.defense as TeamStats[] },
  };
  const r = scoreMatchup('Detroit Lions', 'Minnesota Vikings', league);
  console.log(`DET @ MIN (Week 15) — live pare.gg tables updated ${String(o.updatedAt)} — status: ${r.status}`);
  console.log('\nALL CANDIDATES (score · ✓ clears 0.45 · kind · family/subject · text)');
  for (const n of r.candidates) console.log(`${f3(n.score)} ${n.belowCutoff ? '·' : '✓'} ${n.kind.padEnd(20)} ${`${n.family}/${short(n.subject)}`.padEnd(18)} ${n.text}`);
  console.log('\nTRACKED 5');
  r.notes.forEach((n, i) => console.log(noteLine(n, i)));
}

// ── task D ────────────────────────────────────────────────────────────────────

async function prereg(): Promise<void> {
  if (existsSync(PREREG)) throw new Error(`${PREREG} exists — pre-registration is write-once`);
  const lines = await gameLines(Array.from({ length: PRE_WEEK }, (_, i) => i + 1));
  if (lines.some((l) => l.week > PRE_WEEK)) throw new Error('blind guard: a post-cutoff line leaked in');
  const season = buildSeasonRows(lines, NFL_TEAMS, PRE_WEEK);
  const last4 = buildLast4RowsThrough(lines, NFL_TEAMS, PRE_WEEK);
  const league = { ...season, last4 };
  const tables = buildTables(league);
  const schedule = await studySchedule();

  const games = schedule.map((g) => ({ eventId: g.eventId, date: g.date, result: scoreMatchup(g.away, g.home, league, { tables }) }));
  const top = (r: MatchupNotesResult) => r.notes[0]?.score ?? 0;

  // Pick rules (fixed before scoring was looked at).
  const p1 = [...games].sort((a, b) => top(b.result) - top(a.result))[0];
  const svsBest = (r: MatchupNotesResult) => Math.max(0, ...r.notes.filter((n) => n.kind === 'strength-vs-strength').map((n) => n.score));
  const p2 = [...games].filter((g) => g !== p1 && svsBest(g.result) > 0).sort((a, b) => svsBest(b.result) - svsBest(a.result))[0];
  const evens = games.filter((g) => g !== p1 && g !== p2 && g.result.status === 'even');
  const p3 = (evens.length ? evens : games.filter((g) => g !== p1 && g !== p2)).sort((a, b) => top(a.result) - top(b.result))[0];
  const picks = [
    { rule: '1 · biggest mismatch (highest top-note score)', eventId: p1.eventId },
    { rule: '2 · strength vs. strength (highest-scoring strength-vs-strength note among the other games)', eventId: p2?.eventId ?? '' },
    { rule: `3 · even matchup (${evens.length ? 'status even; lowest top score' : 'NO even game — fallback: lowest top score'})`, eventId: p3.eventId },
  ];

  const dump: PreGameDump = { generatedAt: new Date().toISOString(), league: { ...season, last4 }, games, picks };
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(PREREG_JSON, JSON.stringify(dump, null, 1));

  const gameTitle = (g: (typeof games)[number]) => `${g.result.away} @ ${g.result.home} (event ${g.eventId}, ${g.date.slice(0, 10)})`;
  const md: string[] = [];
  md.push(
    `# Matchup Notes — pre-registration (Week ${STUDY_WEEK}, ${SEASON})`,
    '',
    `Written ${dump.generatedAt} by \`scripts/matchup-notes-study.ts prereg\`, BEFORE any Week ${STUDY_WEEK} score or box score was fetched.`,
    `SHA-256 + timestamp: \`docs/devnotes/matchup-notes-study/prereg-hash.log\`. This file is never edited after that hash. Full scores for every game: \`docs/devnotes/matchup-notes-study/w14-pregame.json\`.`,
    '',
    '## Data (no leakage)',
    `- Pre-game tables rebuilt from ESPN box scores of weeks 1–${PRE_WEEK} only (\`lib/matchupNotes/seasonRows.ts\`): ${season.offense.length} offense / ${season.defense.length} defense rows, last-4 = each team's last 4 games played by Week ${PRE_WEEK}.`,
    `- The Week ${STUDY_WEEK} scoreboard was read for team pairings only; scores were dropped before saving (\`.cache/matchup-notes/${SEASON}/w${STUDY_WEEK}-schedule-no-scores.json\`).`,
    '- Box scores have no passer rating (yards are net of sacks) and no explosive plays, so notes on those two stats cannot fire in this study (they can on the live tables).',
    `- Scorer: \`lib/matchupNotes/notes.ts\`, knobs \`lib/matchupNotes/config.ts\` (cutoff ${C.cutoff}, ${C.trackedPerGame} tracked, ≤ ${C.maxPerSubject} per offense, min games ${LEAN_CONFIG.minGames}).`,
    '',
    '## Claims (fixed now, graded later)',
    '- Offense vs. weak defense (`pairing`): the offense\'s stat in the game is ABOVE its own pre-game per-game average (rates: season rate).',
    '- Strength vs. strength, and strong defense vs. weak offense (`defense-edge`): the offense\'s stat is BELOW its own pre-game average.',
    '- Defensive grind: total points BELOW the sum of both teams\' pre-game points-scored averages. Shootout / mirror: ABOVE that sum (the mirror uses its own stat).',
    '- Turnover notes: the team with the better pre-game turnover margin per game wins the game\'s turnover battle (fewer giveaways). Equal giveaways = no result.',
    '- Momentum clash: the improving unit beats its own pre-game SEASON average (offense above / defense allows below).',
    '- Spotlight: strong offense above its average, weak offense below; strong defense allows below its average, weak defense above.',
    '- Single-team styles (glass cannon, stalls in the red zone, chain mover, clock eater, one-dimensional, funnel, bend-don\'t-break): the claim printed under each note.',
    '- No result (excluded from every count, reported): a stat with no denominator in the game (e.g. 0 red-zone trips), an exact tie with the baseline.',
    '',
    '## Control (luck baseline)',
    `For every graded note, the SAME claim is applied to every Week ${STUDY_WEEK} team-game (e.g. "team X scores below its own average" for all ~${schedule.length * 2} team-games; game-level claims for all ${schedule.length} games). Its hit share = that note's base rate. Expected hits = sum of the base rates of the graded notes; we compare actual hits with that.`,
    '',
    '## Pass bar (proposed — Kobe approves before grading)',
    '- Graded set = the above-cutoff notes in the 3 games (below-cutoff notes are reported, not judged).',
    '- **FAIL (formula looks broken):** hits ≤ expected hits from the control (no better than luck).',
    '- **PASS (smoke test only):** hit rate ≥ the control\'s average base rate + 15 percentage points.',
    '- In between: **INCONCLUSIVE.**',
    '- Every rate is reported as "k of n" with a Wilson 95% range. Honest limit: with ~10 graded notes the range is about ±30 points, so this can catch a broken formula, not prove a good one. A pass only earns the Weeks 5–14 backtest; it does not ship anything.',
    '',
    '## The 3 picks',
  );
  for (const p of picks) {
    const g = games.find((x) => x.eventId === p.eventId);
    if (!g) {
      md.push(`### ${p.rule}`, '', 'No game qualified.', '');
      continue;
    }
    md.push(`### ${p.rule}`, '', `**${gameTitle(g)}** — status \`${g.result.status}\``, '', ...g.result.notes.map(noteLine), '');
  }
  md.push('## Every Week 14 game (pick audit)', '', '| Game | Status | Top score | Top note |', '|---|---|---|---|');
  for (const g of [...games].sort((a, b) => top(b.result) - top(a.result))) {
    md.push(`| ${short(g.result.away)} @ ${short(g.result.home)} | ${g.result.status} | ${f3(top(g.result))} | ${(g.result.notes[0]?.text ?? '—').replace(/\|/g, '/')} |`);
  }
  md.push('');
  const text = md.join('\n');
  writeFileSync(PREREG, text);
  const hash = sha256(readFileSync(PREREG, 'utf8'));
  appendFileSync(HASH_LOG, `${new Date().toISOString()}  sha256 ${hash}  docs/devnotes/matchup-notes-study-preregistration.md\n`);
  console.log(text);
  console.log(`\nsha256 ${hash} → ${HASH_LOG}`);
}

// ── task E ────────────────────────────────────────────────────────────────────

async function grade(): Promise<void> {
  const logged = readFileSync(HASH_LOG, 'utf8').trim().split('\n')[0].split(/\s+/)[2];
  const now = sha256(readFileSync(PREREG, 'utf8'));
  if (logged !== now) throw new Error(`pre-registration changed since it was hashed (${logged} ≠ ${now})`);
  const dump = JSON.parse(readFileSync(PREREG_JSON, 'utf8')) as PreGameDump;
  const pre = { offense: dump.league.offense, defense: dump.league.defense };

  const w14 = await gameLines([STUDY_WEEK]);
  const week: WeekGame[] = dump.games.flatMap((g) => {
    const lines = w14.filter((l) => l.eventId === g.eventId);
    return lines.length === 2 ? [{ away: g.result.away, home: g.result.home, lines }] : [];
  });

  const rows: Array<Record<string, unknown>> = [];
  let hits = 0;
  let n = 0;
  let expected = 0;
  let below = { hits: 0, n: 0 };
  for (const p of dump.picks) {
    const g = dump.games.find((x) => x.eventId === p.eventId);
    const wg = week.find((x) => x.lines[0]?.eventId === p.eventId);
    if (!g || !wg) continue;
    console.log(`\n${p.rule}\n${g.result.away} @ ${g.result.home}: ${wg.lines.map((l) => `${l.team} ${l.points}`).join(' – ')}`);
    for (const note of g.result.notes) {
      if (!note.claim) continue;
      const res = evaluateClaim(note.claim, wg.lines);
      const control = baseRate(controlClaims(note.claim, week, pre));
      rows.push({ eventId: p.eventId, id: note.id, score: note.score, belowCutoff: note.belowCutoff, claim: note.claim.text, actual: res.actual, outcome: res.outcome, control });
      console.log(`  ${f3(note.score)} ${note.belowCutoff ? 'below' : 'SHOW '} ${res.outcome.padEnd(9)} actual ${res.actual.padEnd(22)} control ${control.hits}/${control.n} (${pctS(control.rate)})  ${note.text}`);
      if (res.outcome === 'no-result') continue;
      if (note.belowCutoff) {
        below = { hits: below.hits + (res.outcome === 'hit' ? 1 : 0), n: below.n + 1 };
        continue;
      }
      n += 1;
      if (res.outcome === 'hit') hits += 1;
      expected += control.rate;
    }
  }
  const ci = wilson(hits, n);
  const ctrlAvg = n ? expected / n : NaN;
  const verdict = hits <= expected ? 'FAIL' : hits / n >= ctrlAvg + 0.15 ? 'PASS (smoke test)' : 'INCONCLUSIVE';
  const summary = { graded: { hits, n, rate: hits / n, wilson: ci }, expectedHits: expected, controlAvg: ctrlAvg, belowCutoff: below, verdict };
  writeFileSync(RESULTS_JSON, JSON.stringify({ gradedAt: new Date().toISOString(), summary, rows }, null, 1));
  console.log(`\nAbove-cutoff: ${hits} of ${n} (${pctS(hits / n)}, 95% range ${pctS(ci.lo)}–${pctS(ci.hi)}) vs control avg ${pctS(ctrlAvg)} (expected ${expected.toFixed(2)} hits)`);
  console.log(`Below-cutoff (not judged): ${below.hits} of ${below.n}`);
  console.log(`Verdict: ${verdict}`);
}

const cmd = process.argv[2];
const run = cmd === 'lvm' ? lvm : cmd === 'prereg' ? prereg : cmd === 'grade' ? grade : null;
if (!run) {
  console.error('usage: matchup-notes-study.ts lvm | prereg | grade');
  process.exit(1);
}
run().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
