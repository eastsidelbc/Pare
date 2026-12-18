import { describe, expect, it } from 'vitest';
import { formatMetricValue } from '@/lib/metricsConfig';

describe('formatMetricValue — time (decimal minutes → M:SS)', () => {
  it('per game: 27.625 min → 27:38', () => {
    expect(formatMetricValue(27.625, 'time')).toBe('27:38');
  });
  it('rounds to whole seconds first: never :60', () => {
    expect(formatMetricValue(27.999, 'time')).toBe('28:00');
    expect(formatMetricValue('29.9999', 'time')).toBe('30:00');
  });
  it('season total (TOT) stays M:SS, not a raw decimal', () => {
    expect(formatMetricValue('388.0333333', 'time')).toBe('388:02');
  });
  it('pads seconds', () => {
    expect(formatMetricValue(30.05, 'time')).toBe('30:03');
  });
});
