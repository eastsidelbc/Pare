/** View state kept per screen for the session (navigation contract rule 6). */
import { describe, expect, it } from 'vitest';
import { createViewMemory } from '../viewState';

describe('view memory', () => {
  it('returns the fallback until a value is written, then the value', () => {
    const m = createViewMemory();
    expect(m.read('standings:view', 'division')).toBe('division');
    m.write('standings:view', 'playoffs');
    expect(m.read('standings:view', 'division')).toBe('playoffs');
    expect(m.read('leaders:fantasy', false)).toBe(false);
  });
});

describe('view memory: My Team roster (phase 4)', () => {
  it('keeps the filter, open rows and pins per roster key; two rosters never share', () => {
    const m = createViewMemory();
    m.write('myteam:filter', 'WR');
    m.write('myteam:open', new Set(['p1', 'p2']));
    m.write('myteam:pins', ['p3']);
    expect(m.read('myteam:filter', 'ALL')).toBe('WR');
    expect([...m.read<ReadonlySet<string>>('myteam:open', new Set())]).toEqual(['p1', 'p2']);
    expect(m.read<string[]>('myteam:pins', [])).toEqual(['p3']);
    // The sandbox's second roster has its own key.
    expect(m.read('sandbox:gameday:filter', 'ALL')).toBe('ALL');
  });
});
