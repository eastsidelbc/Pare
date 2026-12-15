/**
 * Prop card weather strip (plan docs/plans/2026-12-14-prop-row-arrows.md): pregame fact only,
 * "Indoors" from the venue's roof flag, hidden once the game starts.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import WeatherStrip from '@/components/leans/WeatherStrip';
import { parseMarket, type GameMarket } from '@/lib/leans/market';
import { weatherFact } from '@/lib/leans/weather';

const outdoor = parseMarket(null, { gameInfo: { venue: { id: '3806', fullName: 'Lincoln Financial Field', grass: true }, weather: { temperature: 51, gust: 14, precipitation: 49 } } }, false);
const dome = parseMarket(null, { gameInfo: { venue: { id: '3727', fullName: 'Ford Field', grass: false } } }, true);

describe('weatherFact', () => {
  it('outdoor forecast → gusts · temp · rain', () => {
    expect(weatherFact(outdoor, false)).toEqual({ kind: 'outdoor', venue: 'Lincoln Financial Field', tempF: 51, gustMph: 14, precipPct: 49 });
  });
  it('a roof → Indoors + the stadium (dome games have no forecast)', () => {
    expect(weatherFact(dome, false)).toEqual({ kind: 'indoor', venue: 'Ford Field' });
  });
  it('hidden once the game starts, with no market, or with nothing to say', () => {
    expect(weatherFact(outdoor, true)).toBeNull();
    expect(weatherFact(null, false)).toBeNull();
    const unknownRoof = parseMarket(null, { gameInfo: { venue: { fullName: 'Empower Field' } } });
    expect(unknownRoof?.venue?.indoor).toBeNull();
    expect(weatherFact(unknownRoof, false)).toBeNull();
    const blank = { ...(outdoor as GameMarket), weather: { tempF: null, gustMph: null, precipPct: null } };
    expect(weatherFact(blank, false)).toBeNull();
  });
  it('covered stadium ESPN calls outdoor (SoFi) → Indoors, forecast ignored', () => {
    const sofi = parseMarket(null, { gameInfo: { venue: { id: '7065', fullName: 'SoFi Stadium', grass: false }, weather: { temperature: 73, gust: 5, precipitation: 0 } } }, false);
    expect(weatherFact(sofi, false)).toEqual({ kind: 'indoor', venue: 'SoFi Stadium' });
  });
  it('rounds decimals', () => {
    const m = { ...(outdoor as GameMarket), weather: { tempF: 50.6, gustMph: null, precipPct: 9.4 } };
    expect(weatherFact(m, false)).toEqual({ kind: 'outdoor', venue: 'Lincoln Financial Field', tempF: 51, gustMph: null, precipPct: 9 });
  });
});

describe('WeatherStrip', () => {
  it('outdoor: gusts, temp, rain, "Forecast"; no arrows', () => {
    const html = renderToStaticMarkup(createElement(WeatherStrip, { fact: { kind: 'outdoor', venue: 'EverBank Stadium', tempF: 41, gustMph: 26, precipPct: 60 } }));
    expect(html).toContain('EverBank Stadium');
    expect(html).toContain('data-weather="outdoor"');
    expect(html).toMatch(/Gusts .*26 mph/);
    expect(html).toContain('41°');
    expect(html).toContain('60%');
    expect(html).toContain('Forecast');
    expect(html).not.toMatch(/[▲▼]/);
  });
  it('outdoor with missing parts skips them', () => {
    const html = renderToStaticMarkup(createElement(WeatherStrip, { fact: { kind: 'outdoor', venue: null, tempF: 41, gustMph: null, precipPct: null } }));
    expect(html).toContain('Forecast');
    expect(html).not.toContain('Gusts');
    expect(html).not.toContain('rain');
  });
  it('framed (game screen): its own card, no bottom hairline', () => {
    const html = renderToStaticMarkup(createElement(WeatherStrip, { fact: { kind: 'indoor', venue: 'SoFi Stadium' }, framed: true }));
    expect(html).not.toContain('border-bottom');
    expect(html).toContain('SoFi Stadium');
  });
  it('indoor: "Indoors · <stadium>", no "Forecast"', () => {
    const html = renderToStaticMarkup(createElement(WeatherStrip, { fact: { kind: 'indoor', venue: 'Ford Field' } }));
    expect(html).toContain('Indoors');
    expect(html).toContain('Ford Field');
    expect(html).not.toContain('Forecast');
  });
});
