/**
 * MatchupCard screen-reader name (WCAG 2.5.3 "label in name"). The card button's name has to
 * contain what the card shows, so voice control ("tap Falcons") and screen readers agree with
 * the screen. Home used to override it with "Compare Atlanta Falcons at Las Vegas Raiders",
 * which axe flags as label-content-name-mismatch. Both modes now take the name from the
 * visible text; Home keeps aria-expanded because the tap opens the inline compare.
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import MatchupCard from '@/components/schedule/MatchupCard';
import { matchup, render } from '@/lib/leans/__tests__/renderFixtures';

const button = (html: string) => html.match(/<button[^>]*>/)?.[0] ?? '';

describe('MatchupCard accessible name', () => {
  const m = matchup('ATL', 'LV');

  it('Home (accordion): no aria-label override, so the name is the visible text', () => {
    const html = render(createElement(MatchupCard, { matchup: m, isOpen: false, onToggle: () => {} }));
    expect(button(html)).not.toContain('aria-label');
    expect(html).toContain('Falcons');
    expect(html).toContain('Raiders');
  });

  it('Home (accordion): still a disclosure — aria-expanded follows isOpen', () => {
    const closed = render(createElement(MatchupCard, { matchup: m, isOpen: false, onToggle: () => {} }));
    const open = render(createElement(MatchupCard, { matchup: m, isOpen: true, onToggle: () => {} }));
    expect(button(closed)).toContain('aria-expanded="false"');
    expect(button(open)).toContain('aria-expanded="true"');
  });

  it('Leans (link): no aria-label, no aria-expanded', () => {
    const html = render(createElement(MatchupCard, { matchup: m, mode: 'link', onToggle: () => {} }));
    expect(button(html)).not.toContain('aria-label');
    expect(button(html)).not.toContain('aria-expanded');
  });
});
