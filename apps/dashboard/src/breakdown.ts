import {
  type Fact,
  type ItemParts,
  inPeriod,
  median,
  type Part,
  type Period,
  percentile,
  previousPeriod,
} from '@metrics/core';

// The history panel's breakdown of a metric's items into timed parts (M9), e.g. a pipeline run's jobs.
// Pure, so the choices (which run is typical, which parts set its duration) are unit-tested.

/** A job may be queued a moment after the job it waited for ended (seconds). */
const HANDOFF_SLACK_S = 5;

export interface TypicalItem {
  fact: Fact;
  item: ItemParts;
  /** Indices into `item.parts` on the critical path, first to last. */
  critical: number[];
  /** Parts in display order: by lane, then queue and start time. */
  order: number[];
  /** Lanes in order of first appearance; empty when there is at most one. */
  lanes: string[];
}

/**
 * The item with the median value among the period's facts that have parts (the lower middle one for
 * an even count): a real run, not an average of runs.
 */
export function typicalItem(
  facts: readonly Fact[],
  parts: ReadonlyMap<string, ItemParts>,
  period: Period,
): TypicalItem | null {
  const candidates = facts
    .filter((f) => inPeriod(f.ts, period) && (parts.get(f.item_key)?.parts.length ?? 0) > 0)
    .sort((a, b) => a.value - b.value || a.ts.localeCompare(b.ts));
  const fact = candidates[Math.floor((candidates.length - 1) / 2)];
  const item = fact ? parts.get(fact.item_key) : undefined;
  if (!fact || !item) return null;
  const lanes = [...new Set(item.parts.map((p) => p.lane ?? ''))];
  const laneOf = (p: Part) => lanes.indexOf(p.lane ?? '');
  const order = item.parts
    .map((_, i) => i)
    .sort((a, b) => {
      const pa = item.parts[a] as Part;
      const pb = item.parts[b] as Part;
      return (
        laneOf(pa) - laneOf(pb) ||
        pa.queued - pb.queued ||
        pa.started - pb.started ||
        pa.name.localeCompare(pb.name)
      );
    });
  return {
    fact,
    item,
    critical: criticalPath(item.parts),
    order,
    lanes: lanes.length > 1 ? lanes : [],
  };
}

/**
 * The chain of parts that set the item's duration, inferred from times alone (GitHub returns no job
 * dependencies): start from the part that ended last, then repeatedly step to the part that ended
 * latest at the moment the current one was queued — the one it waited for. Ends at a part queued
 * with the item.
 */
export function criticalPath(parts: readonly Part[]): number[] {
  if (parts.length === 0) return [];
  let current = parts.reduce((best, p, i) => {
    const b = parts[best] as Part;
    return p.ended > b.ended || (p.ended === b.ended && p.started > b.started) ? i : best;
  }, 0);
  const path = [current];
  for (;;) {
    const queued = (parts[current] as Part).queued;
    let previous = -1;
    parts.forEach((p, i) => {
      if (path.includes(i)) return;
      if (p.ended > queued + HANDOFF_SLACK_S || p.ended < queued - HANDOFF_SLACK_S) return;
      if (previous === -1 || p.ended > (parts[previous] as Part).ended) previous = i;
    });
    if (previous === -1) break;
    path.unshift(previous);
    current = previous;
  }
  return path;
}

export interface PartStats {
  name: string;
  lane?: string;
  /** Items of the period the part ran in. */
  runs: number;
  /** Running time in seconds: median and 90th percentile. */
  median: number;
  p90: number;
  /** Median wait for a runner, in seconds. */
  wait: number;
  /** Share of the items in which the part was on the critical path. */
  critical: number;
  /** Median running time in the previous period of the same length; null without runs there. */
  previousMedian: number | null;
}

/** Each part's running time, wait and critical-path share over the period's items, slowest first. */
export function partStats(
  facts: readonly Fact[],
  parts: ReadonlyMap<string, ItemParts>,
  period: Period,
): PartStats[] {
  const collect = (p: Period) => {
    const byName = new Map<
      string,
      { lane?: string; run: number[]; wait: number[]; crit: number }
    >();
    for (const fact of facts) {
      if (!inPeriod(fact.ts, p)) continue;
      const item = parts.get(fact.item_key);
      if (!item) continue;
      const critical = new Set(criticalPath(item.parts));
      item.parts.forEach((part, i) => {
        const key = `${part.lane ?? ''}\u0000${part.name}`;
        const entry = byName.get(key) ?? {
          ...(part.lane === undefined ? {} : { lane: part.lane }),
          run: [],
          wait: [],
          crit: 0,
        };
        entry.run.push(part.ended - part.started);
        entry.wait.push(part.started - part.queued);
        if (critical.has(i)) entry.crit += 1;
        byName.set(key, entry);
      });
    }
    return byName;
  };
  const current = collect(period);
  const previous = collect(previousPeriod(period));
  return [...current]
    .map(([key, e]) => {
      const before = previous.get(key);
      return {
        name: key.slice(key.indexOf('\u0000') + 1),
        ...(e.lane === undefined ? {} : { lane: e.lane }),
        runs: e.run.length,
        median: median(e.run) ?? 0,
        p90: percentile(e.run, 0.9) ?? 0,
        wait: median(e.wait) ?? 0,
        critical: e.crit / e.run.length,
        previousMedian: before ? (median(before.run) ?? null) : null,
      };
    })
    .sort((a, b) => b.median - a.median || a.name.localeCompare(b.name));
}

/** A duration in seconds, compact: "45 s", "5 m 24 s", "1 h 05 m". */
export function formatSeconds(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  if (s < 3600) {
    const rest = s % 60;
    return rest === 0 ? `${Math.floor(s / 60)} m` : `${Math.floor(s / 60)} m ${pad(rest)} s`;
  }
  const minutes = Math.round((s % 3600) / 60);
  return `${Math.floor(s / 3600)} h ${pad(minutes)} m`;
}

const pad = (n: number) => String(n).padStart(2, '0');

const STEPS_S = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200];

/** Axis ticks for a span in seconds: round steps, at most `max` of them after zero. */
export function timeTicks(span: number, max = 6): number[] {
  const step = STEPS_S.find((s) => span / s <= max) ?? Math.ceil(span / max / 3600) * 3600;
  const ticks: number[] = [];
  for (let t = 0; t <= span + 1e-9; t += step) ticks.push(t);
  return ticks;
}
