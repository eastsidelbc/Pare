import { describe, expect, it } from 'vitest';
import { currentSection } from '../currentSection';

describe('currentSection (Leaders jump capsule)', () => {
  const HEADER = 53;
  const BAND = 64;

  it('is the first section at the top of the page', () => {
    expect(currentSection([60, 900, 1800], HEADER, BAND, false)).toBe(0);
  });

  it('is the last section whose top reached the band under the header', () => {
    expect(currentSection([-1200, -300, HEADER + BAND, 900], HEADER, BAND, false)).toBe(2);
    expect(currentSection([-1200, -300, HEADER + BAND + 1, 900], HEADER, BAND, false)).toBe(1);
  });

  it('measures from the header bottom, not the window top (a section under the header is passed)', () => {
    expect(currentSection([-400, 40], HEADER, 0, false)).toBe(1);
  });

  it('is the last section at the very bottom, even if it never reached the band', () => {
    expect(currentSection([-900, -100, 500], HEADER, BAND, true)).toBe(2);
  });

  it('is -1 with no sections', () => {
    expect(currentSection([], HEADER, BAND, false)).toBe(-1);
  });
});
