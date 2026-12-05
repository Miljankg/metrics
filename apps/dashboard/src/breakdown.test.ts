import type { Fact, ItemParts, Period } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { criticalPath, formatSeconds, partStats, timeTicks, typicalItem } from './breakdown.ts';

const fact = (key: string, day: number, minutes: number): Fact => ({
  item_key: key,
  ts: `2026-11-${String(day).padStart(2, '0')}T12:00:00.000Z`,
  value: minutes / 60,
  repo: 'acme/web',
  labels: [],
  actor_id: 'U',
  url: `https://github.com/acme/web/actions/runs/${key}`,
});

const part = (name: string, queued: number, started: number, ended: number, lane?: string) => ({
  name,
  queued,
  started,
  ended,
  ...(lane ? { lane } : {}),
});

// lint and test start together; build waits for test; done waits for build. lint is off the path.
const RUN: ItemParts['parts'] = [
  part('done', 300, 305, 310),
  part('lint', 0, 3, 60),
  part('test', 0, 10, 200),
  part('build', 200, 230, 300),
];
const items = (entries: [string, ItemParts['parts']][]) =>
  new Map(
    entries.map(([key, parts]) => [
      key,
      { item_key: key, start: '2026-11-01T00:00:00.000Z', parts },
    ]),
  );

const PERIOD: Period = {
  start: new Date('2026-11-16T00:00:00Z'),
  end: new Date('2026-11-30T00:00:00Z'),
  days: 14,
};

describe('criticalPath', () => {
  it('walks back from the last part through the parts each one waited for', () => {
    expect(criticalPath(RUN).map((i) => RUN[i]?.name)).toEqual(['test', 'build', 'done']);
  });

  it('is the last part alone when nothing ended as it was queued', () => {
    expect(criticalPath([part('a', 0, 1, 50), part('b', 0, 2, 90)])).toEqual([1]);
    expect(criticalPath([])).toEqual([]);
  });
});

describe('typicalItem', () => {
  const parts = items([
    ['r1', RUN],
    ['r2', RUN],
    ['r3', RUN],
    ['r4', RUN],
  ]);

  it('picks the run with the median duration in the period, with lanes and display order', () => {
    const facts = [fact('r1', 17, 9), fact('r2', 18, 3), fact('r3', 19, 5), fact('old', 2, 1)];
    const typical = typicalItem(facts, parts, PERIOD);
    expect(typical?.fact.item_key).toBe('r3');
    expect(typical?.order.map((i) => RUN[i]?.name)).toEqual(['lint', 'test', 'build', 'done']);
    expect(typical?.lanes).toEqual([]);
  });

  it('takes the lower middle of an even count, and skips runs without parts', () => {
    const facts = [fact('r1', 17, 9), fact('r2', 18, 3), fact('r3', 19, 5), fact('r4', 20, 7)];
    expect(typicalItem(facts, parts, PERIOD)?.fact.item_key).toBe('r3');
    expect(typicalItem([fact('x', 17, 1)], parts, PERIOD)).toBeNull();
  });

  it('orders by lane when the parts come from several workflows', () => {
    const multi = [part('e2e', 100, 110, 200, 'E2E'), part('build', 0, 5, 100, 'Build')];
    const typical = typicalItem([fact('m', 17, 3)], items([['m', multi]]), PERIOD);
    expect(typical?.lanes).toEqual(['E2E', 'Build']);
    expect(typical?.order).toEqual([0, 1]);
  });
});

describe('partStats', () => {
  it('summarises each part over the period, slowest first, against the previous period', () => {
    const slowTest = RUN.map((p) => (p.name === 'test' ? { ...p, ended: 400 } : p));
    const parts = items([
      ['a', RUN],
      ['b', slowTest],
      ['before', RUN.map((p) => (p.name === 'test' ? { ...p, ended: 100 } : p))],
    ]);
    const facts = [fact('a', 17, 5), fact('b', 18, 7), fact('before', 5, 2)];
    const stats = partStats(facts, parts, PERIOD);
    expect(stats.map((s) => s.name)).toEqual(['test', 'build', 'lint', 'done']);
    expect(stats[0]).toEqual({
      name: 'test',
      runs: 2,
      median: 290,
      p90: 370,
      wait: 10,
      critical: 1,
      previousMedian: 90,
    });
    // lint is never on the path.
    expect(stats[2]?.critical).toBe(0);
  });
});

describe('formatSeconds and timeTicks', () => {
  it('formats durations compactly', () => {
    expect(formatSeconds(45)).toBe('45 s');
    expect(formatSeconds(324)).toBe('5 m 24 s');
    expect(formatSeconds(300)).toBe('5 m');
    expect(formatSeconds(3900)).toBe('1 h 05 m');
  });

  it('picks round steps, at most six after zero', () => {
    expect(timeTicks(324)).toEqual([0, 60, 120, 180, 240, 300]);
    expect(timeTicks(1230)).toEqual([0, 300, 600, 900, 1200]);
    expect(timeTicks(25)).toEqual([0, 5, 10, 15, 20, 25]);
  });
});
