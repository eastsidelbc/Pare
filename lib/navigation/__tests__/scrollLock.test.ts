/** One scroll lock for every overlay (navigation contract rule 9): stacks, last one out restores. */
import { describe, expect, it } from 'vitest';
import { createScrollLock } from '../scrollLock';

function fakeBody(overflow = '', paddingRight = '') {
  return { style: { overflow, paddingRight } };
}

describe('scroll lock', () => {
  it('locks while open, restores the page’s own values when closed', () => {
    const body = fakeBody('clip', '3px');
    const lock = createScrollLock(() => body, () => 0);
    const release = lock();
    expect(body.style.overflow).toBe('hidden');
    expect(body.style.paddingRight).toBe('3px'); // no scrollbar → no padding change
    release();
    expect(body.style).toEqual({ overflow: 'clip', paddingRight: '3px' });
  });
  it('stacked overlays: the page stays locked until the last one closes; double release is safe', () => {
    const body = fakeBody();
    const lock = createScrollLock(() => body, () => 0);
    const a = lock();
    const b = lock();
    a();
    a();
    expect(body.style.overflow).toBe('hidden');
    b();
    expect(body.style.overflow).toBe('');
  });
  it('a desktop scrollbar is padded back so the page does not shift', () => {
    const body = fakeBody();
    const release = createScrollLock(() => body, () => 15)();
    expect(body.style.paddingRight).toBe('15px');
    release();
    expect(body.style.paddingRight).toBe('');
  });
});
