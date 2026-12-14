/**
 * Guards the home-screen app (PWA) full-height rule in app/globals.css. Browsers in tests can't
 * emulate iOS standalone, so this checks the rule is present and scoped to standalone only.
 * Why: docs/devnotes/2026-12-13-viewport-test.md.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8');

describe('PWA full height', () => {
  it('sets html to 100lvh and body to 100% inside a standalone-only media query', () => {
    const block = css.match(/@media all and \(display-mode: standalone\) \{\s*html \{ height: 100lvh; \}\s*body \{ height: 100%; \}\s*\}/);
    expect(block).not.toBeNull();
  });

  it('never sets html to 100lvh outside standalone (Safari would clip under its toolbar)', () => {
    expect(css.match(/height: 100lvh/g)).toHaveLength(1);
  });
});
