/**
 * Pushed-screen Back (navigation contract rule 4): real Back when the visit started on another
 * Pare screen, else the tab's first screen (never out of the app).
 */
import { describe, expect, it } from 'vitest';
import { backAction } from '../back';

describe('backAction', () => {
  it('opened straight from a link (we are on the page the visit started on) → push the tab root', () => {
    expect(backAction('/leans/prop/p1', '/leans/prop/p1')).toBe('push');
    expect(backAction('/standings', '/standings')).toBe('push');
    expect(backAction(null, '/leans/prop/p1')).toBe('push');
  });
  it('reached from inside the app → real Back (keeps the previous screen’s spot and filters)', () => {
    expect(backAction('/leans?view=props&side=under', '/leans/prop/p1')).toBe('back');
    expect(backAction('/leans/prop/p1', '/leans/player/9')).toBe('back');
    expect(backAction('/', '/standings')).toBe('back');
  });
});
