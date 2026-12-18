import { describe, expect, it } from 'vitest';
import { pageCountFor, pageOf, swipeTarget, firstOnPage, QUAD_PAGE } from '@/lib/comparisons/pager';

describe('swipeTarget', () => {
  const t = (offset: number, velocity = 0, index = 1, count = 3) =>
    swipeTarget({ index, count, offsetX: offset, velocityX: velocity, threshold: 80 });

  it('stays under the threshold and without a flick', () => {
    expect(t(-79)).toBe(1);
    expect(t(79)).toBe(1);
  });
  it('moves one page past the threshold', () => {
    expect(t(-81)).toBe(2);
    expect(t(81)).toBe(0);
  });
  it('moves one page on a flick (> 500 px/s), even when short', () => {
    expect(t(-10, -600)).toBe(2);
    expect(t(10, 600)).toBe(0);
  });
  it('never leaves the ends', () => {
    expect(t(-200, 0, 2)).toBe(2);
    expect(t(200, 0, 0)).toBe(0);
  });
});

describe('iPad pages of four', () => {
  it('the active comparison picks the page', () => {
    expect(QUAD_PAGE).toBe(4);
    expect(pageOf(0)).toBe(0);
    expect(pageOf(3)).toBe(0);
    expect(pageOf(4)).toBe(1); // a 5th comparison (deep link, "Open full") is on page 2
    expect(pageOf(7)).toBe(1);
  });
  it('counts one "+" slot when there is room to add', () => {
    expect(pageCountFor(1, true)).toBe(1);
    expect(pageCountFor(3, true)).toBe(1);
    expect(pageCountFor(4, true)).toBe(2); // page 2 = only the "+" card
    expect(pageCountFor(4, false)).toBe(1);
    expect(pageCountFor(8, false)).toBe(2);
    expect(pageCountFor(0, true)).toBe(1);
  });
  it("a page's first comparison, or none on the add-only page", () => {
    expect(firstOnPage(0, 5)).toBe(0);
    expect(firstOnPage(1, 5)).toBe(4);
    expect(firstOnPage(1, 4)).toBeNull();
  });
});
