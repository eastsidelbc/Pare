/**
 * TeamGrid (first-launch picker + Home "Your teams" sheet) screen-reader name, WCAG 2.5.3.
 * Each chip shows "DAL" (+ "Cowboys" on a tile) but was named "Dallas Cowboys" by aria-label,
 * so the name didn't contain the visible text (axe label-content-name-mismatch, 2026-11-24).
 * Now: no aria-label; the visible text + a screen-reader-only full name. aria-pressed carries
 * "in Your teams".
 */
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import TeamGrid from '@/components/favorites/TeamGrid';
import { render } from '@/lib/leans/__tests__/renderFixtures';

/** The DAL button's markup (from its `<button` to its `</button>`). */
const dal = (html: string) => {
  const at = html.indexOf('Dallas Cowboys');
  return html.slice(html.lastIndexOf('<button', at), html.indexOf('</button>', at));
};

describe('TeamGrid accessible names', () => {
  for (const variant of ['chip', 'tile'] as const) {
    it(`${variant}: no aria-label; full team name for screen readers; aria-pressed = picked`, () => {
      const html = render(createElement(TeamGrid, { selected: ['DAL'], onToggle: () => {}, conference: 'NFC', variant }));
      const b = dal(html);
      expect(b).not.toContain('aria-label');
      expect(b).toContain('aria-pressed="true"');
      expect(b).toMatch(/<span class="sr-only">Dallas Cowboys<\/span>/);
    });
  }
});
