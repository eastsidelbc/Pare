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
