import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { APP_CONSTANTS } from '@/config/constants';
import { MAX_COMPARISONS_NOTICE } from '../notice';
import StatusToast from '@/components/ui/StatusToast';
import { NOTICE_MS } from '@/lib/hooks/useTimedNotice';

describe('Compare full notice (nav-simplify N)', () => {
  it('names the cap from APP_CONSTANTS (one source for My Team, Home, Compare)', () => {
    expect(APP_CONSTANTS.MAX_COMPARISONS).toBe(8);
    expect(MAX_COMPARISONS_NOTICE).toBe('Compare is full (8 tabs) — close one first');
  });

  it('stays up 2.2 s', () => {
    expect(NOTICE_MS).toBe(2200);
  });

  it('StatusToast renders nothing on the server (portal is client-only), with or without a message', () => {
    expect(renderToStaticMarkup(createElement(StatusToast, { message: MAX_COMPARISONS_NOTICE }))).toBe('');
    expect(renderToStaticMarkup(createElement(StatusToast, { message: null }))).toBe('');
  });
});
