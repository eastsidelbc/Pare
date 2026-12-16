/**
 * Mockup data only (not shipped): face-value matchup facts for every Week 15 game from the LIVE
 * pare.gg tables. Reuses rankTable/worstRank from the paused scorer. Output → week15-facts.txt.
 *   npx vite-node --config vitest.config.ts docs/plans/2026-12-15-home-matchup-notes-simple/week15-facts.ts
 */
import { rankTable, worstRank, type UnitRank } from '@/lib/matchupNotes/notes';
import type { TeamStats } from '@/lib/types';

const get = async <T>(u: string): Promise<T> => (await fetch(u, { signal: AbortSignal.timeout(20000) })).json() as Promise<T>;

interface Story { key: string; off: string; def: string; offName: string; defName: string }
// Headline stat per story (DECISIONS #5). turnovers handled apart (team vs team).
const STORIES: Story[] = [
  { key: 'scoring', off: 'points', def: 'points', offName: 'scoring offense', defName: 'scoring defense' },
  { key: 'passing', off: 'pass_net_yds_per_att', def: 'pass_net_yds_per_att', offName: 'passing offense', defName: 'pass defense' },
  { key: 'rushing', off: 'rush_yds_per_att', def: 'rush_yds_per_att', offName: 'rushing offense', defName: 'run defense' },
  { key: 'downs', off: 'third_down_pct', def: 'third_down_pct', offName: '3rd-down offense', defName: '3rd-down defense' },
  { key: 'redzone', off: 'red_zone_td_pct', def: 'red_zone_td_pct', offName: 'red-zone offense', defName: 'red-zone defense' },
  { key: 'bigplays', off: 'explosive_plays', def: 'explosive_plays', offName: 'big-play offense', defName: 'big-play defense' },
  { key: 'possession', off: 'time_of_possession', def: 'time_of_possession', offName: 'time-of-possession offense', defName: 'time-of-possession defense' },
];
const FIELDS = [...STORIES.map((s) => s.off), 'turnovers', 'takeaways'];

const TOP = Number(process.env.TOP ?? 5);
const nick = (n: string) => n.split(' ').slice(-1)[0];
const ord = (u: UnitRank, fromBottom = false): string => {
  const r = u.rank;
  const sfx = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th');
  const t = u.isTied ? 'T-' : '';
  if (r === 1 && !u.isTied) return fromBottom ? 'best' : 'best';
  if (r === u.total && !u.isTied) return 'worst';
  return `${t}${r}${sfx(r)}`;
};

async function main() {
  const [o, d, l, sch] = await Promise.all([
    get<{ rows: TeamStats[]; updatedAt: string }>('https://pare.gg/api/nfl-2025/offense'),
    get<{ rows: TeamStats[] }>('https://pare.gg/api/nfl-2025/defense'),
    get<{ offense: TeamStats[]; defense: TeamStats[] }>('https://pare.gg/api/nfl-2025/last4'),
    get<{ matchups: { away: { name: string; abbr: string }; home: { name: string; abbr: string }; statusDetail: string }[] }>('https://pare.gg/api/schedule?week=15'),
  ]);
  const off = rankTable(o.rows, 'offense', FIELDS);
  const def = rankTable(d.rows, 'defense', STORIES.map((s) => s.def));
  const offL4 = rankTable(l.offense, 'offense', ['points', 'rush_yds_per_att', 'pass_net_yds_per_att']);
  const R = (t: typeof off, f: string, team: string) => t.get(f)?.get(team);

  console.log(`Week 15 — tables ${o.updatedAt} — top ${TOP} vs bottom ${TOP}\n`);
  for (const m of sch.matchups) {
    const A = m.away.name, H = m.home.name;
    console.log(`=== ${m.away.abbr} @ ${m.home.abbr} (${m.statusDetail})`);
    const facts: { gap: number; text: string }[] = [];
    for (const [x, y] of [[A, H], [H, A]] as const) {
      for (const s of STORIES) {
        const ou = R(off, s.off, x), du = R(def, s.def, y);
        if (ou && du && ou.rank <= TOP && worstRank(du) <= TOP) facts.push({ gap: du.rank - ou.rank, text: `${nick(x)}: ${ord(ou)} ${s.offName} vs. ${nick(y)}: ${ord(du)} ${s.defName}` });
        if (ou && du && ou.rank <= TOP && du.rank <= TOP) console.log(`  SVS ${nick(x)}: ${ord(ou)} ${s.offName} vs. ${nick(y)}: ${ord(du)} ${s.defName}`);
        // strong defense vs weak offense (the mirror, other team's offense)
        const ox = R(off, s.off, y), dx = R(def, s.def, x);
        if (ox && dx && dx.rank <= TOP && worstRank(ox) <= TOP) facts.push({ gap: ox.rank - dx.rank, text: `${nick(x)}: ${ord(dx)} ${s.defName} vs. ${nick(y)}: ${ord(ox)} ${s.offName}` });
      }
      const gv = R(off, 'turnovers', x), tk = R(off, 'takeaways', y);
      if (gv && tk && gv.rank <= TOP && worstRank(tk) <= TOP) facts.push({ gap: tk.rank - gv.rank, text: `${nick(x)}: ${ord(gv)} ball security vs. ${nick(y)}: ${ord(tk)} takeaways` });
      if (gv && tk && worstRank(gv) <= TOP && tk.rank <= TOP) facts.push({ gap: gv.rank - tk.rank, text: `${nick(x)}: ${ord(gv)} ball security vs. ${nick(y)}: ${ord(tk)} takeaways` });
    }
    // de-dupe symmetric (defense loop covers each pair once from both sides) — keep unique text
    const seen = new Set<string>();
    facts.sort((p, q) => q.gap - p.gap).filter((f) => (seen.has(f.text) ? false : (seen.add(f.text), true))).forEach((f) => console.log(`  FACT gap ${f.gap}: ${f.text}`));

    // combos (legs top/bottom 8)
    const B = 8;
    const top = (u?: UnitRank) => !!u && u.rank <= B;
    const bot = (u?: UnitRank) => !!u && worstRank(u) <= B;
    const combos: string[] = [];
    // perfect fit: A strong where H weak AND H strong where A weak (different stories)
    for (const s1 of STORIES) for (const s2 of STORIES) {
      if (s1.key === s2.key) continue;
      if (top(R(off, s1.off, A)) && bot(R(def, s1.def, H)) && top(R(off, s2.off, H)) && bot(R(def, s2.def, A)))
        combos.push(`PERFECT FIT: ${nick(A)} ${ord(R(off, s1.off, A)!)} ${s1.offName} meets ${nick(H)} ${ord(R(def, s1.def, H)!)} ${s1.defName}; ${nick(H)} ${ord(R(off, s2.off, H)!)} ${s2.offName} meets ${nick(A)} ${ord(R(def, s2.def, A)!)} ${s2.defName}`);
    }
    for (const t of [A, H]) {
      const opp = t === A ? H : A;
      const pass = R(off, 'pass_net_yds_per_att', t), run = R(off, 'rush_yds_per_att', t);
      if (pass && run && ((top(pass) && bot(run)) || (top(run) && bot(pass)))) combos.push(`ONE-DIM: ${nick(t)} offense ${ord(pass)} passing / ${ord(run)} rushing`);
      const dp = R(def, 'pass_net_yds_per_att', t), dr = R(def, 'rush_yds_per_att', t);
      if (dp && dr && ((top(dp) && bot(dr)) || (top(dr) && bot(dp)))) combos.push(`FUNNEL: ${nick(t)} defense ${ord(dp)} pass defense / ${ord(dr)} run defense`);
      const sp = R(off, 'points', t), sd = R(def, 'points', t);
      if (top(sp) && bot(sd)) combos.push(`GLASS CANNON: ${nick(t)} ${ord(sp!)} scoring offense / ${ord(sd!)} scoring defense`);
      const sp2 = R(off, 'points', opp);
      void sp2;
    }
    const pa = R(off, 'points', A), ph = R(off, 'points', H);
    if (top(pa) && top(ph)) combos.push(`FIREPOWER BOTH SIDES: ${nick(A)} ${ord(pa!)} / ${nick(H)} ${ord(ph!)} scoring offense`);
    const ra = R(off, 'rush_yds_per_att', A), rh = R(off, 'rush_yds_per_att', H);
    if (top(ra) && top(rh)) combos.push(`GROUND TWICE: ${nick(A)} ${ord(ra!)} / ${nick(H)} ${ord(rh!)} rushing offense`);
    for (const t of [A, H]) for (const f of ['points', 'rush_yds_per_att', 'pass_net_yds_per_att']) {
      const sea = R(off, f, t), l4 = R(offL4, f, t);
      if (sea && l4 && Math.abs(sea.rank - l4.rank) >= 14) combos.push(`MOMENTUM: ${nick(t)} ${f} season ${ord(sea)} → last 4 ${ord(l4)}`);
    }
    combos.forEach((c) => console.log(`  COMBO ${c}`));
    console.log('');
  }
}
void main();
