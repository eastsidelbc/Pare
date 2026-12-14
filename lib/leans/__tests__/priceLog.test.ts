/** Round 04 A5 — the price log rows: open + pregame current, idempotent, `current` stops at kickoff. */
import { describe, expect, it } from 'vitest';
import { lastRows, snapshotRows, type PriceLogGame } from '../priceLog';
import type { BookLine } from '../propLines';

const game: PriceLogGame = { season: 2026, week: 15, eventId: '401', away: 'SF', home: 'LAC', kickoff: new Date('2026-12-18T01:15:00Z') };
const line = (espnId: string, cur: number, over: number | null = null): BookLine => ({
  espnId,
  stat: 'rec',
  open: { target: 2.5, over: -110, under: -110 },
  current: { target: cur, over, under: null },
  updatedAt: null,
});
const before = new Date('2026-12-17T12:00:00Z');
const after = new Date('2026-12-18T02:00:00Z');

describe('price log', () => {
  it('first snapshot: one row per line, open + current', () => {
    const last = new Map();
    const rows = snapshotRows(game, [line('1', 3.5), line('2', 2.5)], before, last);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ season: 2026, week: 15, eventId: '401', espnId: '1', stat: 'rec', current: { target: 3.5 }, kickoff: '2026-12-18T01:15:00.000Z' });
  });
  it('idempotent: the same snapshot again adds nothing; a moved line adds one row', () => {
    const last = new Map();
    snapshotRows(game, [line('1', 3.5), line('2', 2.5)], before, last);
    expect(snapshotRows(game, [line('1', 3.5), line('2', 2.5)], before, last)).toEqual([]);
    expect(snapshotRows(game, [line('1', 3.5, -120), line('2', 2.5)], before, last).map((r) => r.espnId)).toEqual(['1']);
  });
  it('after kickoff: current is never read; only a changed opener is logged', () => {
    const last = new Map();
    snapshotRows(game, [line('1', 3.5)], before, last);
    expect(snapshotRows(game, [line('1', 9.5, 500)], after, last)).toEqual([]);
    const moved = { ...line('1', 9.5), open: { target: 3.5, over: null, under: null } };
    const rows = snapshotRows(game, [moved], after, last);
    expect(rows).toHaveLength(1);
    expect(rows[0].current).toBeNull();
    // A game that started early (scoreboard says live) counts as started too.
    expect(snapshotRows(game, [line('3', 4.5)], before, new Map(), true)[0].current).toBeNull();
  });
  it('reads the file back (last row per key wins; torn lines skipped)', () => {
    const rows = snapshotRows(game, [line('1', 3.5)], before, new Map());
    const moved = snapshotRows(game, [line('1', 4.5)], before, new Map(rows.map((r) => [`401|1|rec`, r])));
    const text = [...rows, ...moved].map((r) => JSON.stringify(r)).join('\n') + '\n{"torn":';
    const last = lastRows(text);
    expect(last.size).toBe(1);
    expect(last.get('401|1|rec')?.current?.target).toBe(4.5);
  });
});
