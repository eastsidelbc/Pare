/**
 * When is the Props board "ready"? Only once the week's games, the week's prop lines AND the
 * bundle for exactly those teams are in. Before this, a bundle for an earlier team list (often
 * the empty one) made the board flash "No prop leans this week yet" before the real board
 * (seen on :4000 2026-11-24: counts logged all-zero, then 8 / 33).
 */
import { describe, expect, it } from 'vitest';
import { propsLoadState } from '../client';

const ready = { gamesStatus: 'ready', linesState: 'ready', bundleState: 'ready' } as const;

describe('propsLoadState', () => {
  it('ready only when games, lines and the matching bundle are all ready', () => {
    expect(propsLoadState(ready)).toBe('ready');
  });
  it('a bundle still loading for the current teams → loading (no empty-board flash)', () => {
    expect(propsLoadState({ ...ready, bundleState: 'loading' })).toBe('loading');
  });
  it('lines or games still loading → loading', () => {
    expect(propsLoadState({ ...ready, linesState: 'loading' })).toBe('loading');
    expect(propsLoadState({ ...ready, gamesStatus: 'loading' })).toBe('loading');
  });
  it('an empty week (no games) is ready — the board is just empty', () => {
    expect(propsLoadState({ ...ready, gamesStatus: 'empty' })).toBe('ready');
  });
  it('lines or bundle failed → error', () => {
    expect(propsLoadState({ ...ready, linesState: 'error' })).toBe('error');
    expect(propsLoadState({ ...ready, bundleState: 'error' })).toBe('error');
  });
});
