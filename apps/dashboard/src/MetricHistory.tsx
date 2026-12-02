import { type Fact, type ManifestMetric, type Period, series, type TimeGrain } from '@metrics/core';
import {
  lazy,
  type RefObject,
  Suspense,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { aggregateLabel, bucketLabel, formatPoint, timeGrains } from './history.ts';
import { type TabGeometry, tabOutline } from './tab-outline.ts';

const HistoryChart = lazy(() => import('./HistoryChart.tsx'));

const GRAIN_LABEL: Record<TimeGrain, string> = { day: 'Day', week: 'Week' };

interface MetricHistoryProps {
  id: string;
  /** DOM id of the tile that opened the panel; the panel joins it like a folder tab. */
  anchorId?: string;
  metric: ManifestMetric;
  facts: readonly Fact[];
  period: Period;
  periodLabel: string;
  grain: TimeGrain;
  onGrainChange: (grain: TimeGrain) => void;
  onClose: () => void;
}

/** One metric over time: a line per day or week of the period, with a table view of the same data. */
export function MetricHistory({
  id,
  anchorId,
  metric,
  facts,
  period,
  periodLabel,
  grain,
  onGrainChange,
  onClose,
}: MetricHistoryProps) {
  const titleId = useId();
  const points = useMemo(
    () => series(facts, metric.aggregate, period, grain),
    [facts, metric.aggregate, period, grain],
  );
  // Bring the panel into view when it opens for a metric (tiles may be far above or below it).
  const panel = useRef<HTMLElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll again whenever another metric opens
  useEffect(() => {
    panel.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [metric.id]);
  const tab = useTabGeometry(panel, anchorId);
  // A rate is already "per day"/"per week"; say how it is bucketed instead of "per day per week".
  const isRate = metric.aggregate === 'per_day' || metric.aggregate === 'per_week';
  const summary = isRate
    ? `${aggregateLabel(metric)}, by ${grain} · ${periodLabel}`
    : `${aggregateLabel(metric)} per ${grain} · ${periodLabel}`;

  return (
    <section
      ref={panel}
      id={id}
      aria-labelledby={titleId}
      className={`relative col-span-full flex flex-col gap-3 rounded-xl border bg-card px-4 pt-3.5 pb-3 ${
        tab ? 'border-transparent bg-clip-padding' : 'border-accent'
      }`}
    >
      {tab && (
        // Behind the tile and the panel (whose own borders are transparent): fills the gap between
        // them and strokes the joined outline. Lives in the grid's isolated stacking context.
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -z-10 overflow-visible fill-card stroke-accent"
          style={{
            left: -1,
            top: tab.tileTop - 1,
            width: tab.width,
            height: tab.height - tab.tileTop,
          }}
          viewBox={`0 ${tab.tileTop} ${tab.width} ${tab.height - tab.tileTop}`}
        >
          <path d={tabOutline(tab)} strokeWidth={1} />
        </svg>
      )}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id={titleId} className="m-0 text-[15px] font-semibold">
            {metric.name} history
          </h2>
          <p className="m-0 text-[12.5px] text-muted">{summary}</p>
        </div>
        <div className="flex items-center gap-2">
          <fieldset className="m-0 flex rounded-lg border border-black/10 p-0.5 dark:border-white/10">
            <legend className="sr-only">Grain</legend>
            {timeGrains(metric).map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={g === grain}
                onClick={() => onGrainChange(g)}
                className="rounded-md px-2.5 py-1 text-[12.5px] text-ink-2 aria-pressed:bg-black/5 aria-pressed:font-semibold aria-pressed:text-ink dark:aria-pressed:bg-white/10"
              >
                {GRAIN_LABEL[g]}
              </button>
            ))}
          </fieldset>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2.5 py-1 text-[12.5px] text-ink-2 hover:bg-black/5 dark:hover:bg-white/10"
          >
            Close
          </button>
        </div>
      </header>

      <Suspense fallback={<div className="h-64 text-[12.5px] text-muted">Loading chart…</div>}>
        <HistoryChart
          points={points}
          metric={metric}
          grain={grain}
          label={`${metric.name}: ${summary}`}
        />
      </Suspense>

      <details className="text-[12.5px]">
        <summary className="cursor-pointer text-ink-2">Table</summary>
        <table className="mt-2 w-full border-collapse tabular-nums">
          <caption className="sr-only">
            {metric.name}: {summary}
          </caption>
          <thead>
            <tr className="text-left text-muted">
              <th scope="col" className="py-1 font-medium">
                {GRAIN_LABEL[grain]}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {aggregateLabel(metric)}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {metric.itemNoun}
              </th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.start.getTime()} className="border-t border-black/5 dark:border-white/10">
                <th scope="row" className="py-1 text-left font-normal">
                  {bucketLabel(p.start, grain)}
                </th>
                <td className="py-1 text-right">{formatPoint(p, metric)}</td>
                <td className="py-1 text-right">{p.count.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

/** The tile's and panel's places, in the panel's frame; re-measured when either changes size. */
function useTabGeometry(
  panel: RefObject<HTMLElement | null>,
  anchorId?: string,
): TabGeometry | null {
  const [geometry, setGeometry] = useState<TabGeometry | null>(null);
  useLayoutEffect(() => {
    const element = panel.current;
    const anchor = anchorId ? document.getElementById(anchorId) : null;
    if (!element || !anchor) return;
    const measure = () => {
      const p = element.getBoundingClientRect();
      const a = anchor.getBoundingClientRect();
      const next: TabGeometry = {
        width: p.width,
        height: p.height,
        tileLeft: a.left - p.left,
        tileRight: a.right - p.left,
        tileTop: a.top - p.top,
      };
      setGeometry((current) =>
        current && (Object.keys(next) as (keyof TabGeometry)[]).every((k) => current[k] === next[k])
          ? current
          : next,
      );
    };
    measure();
    // Column count, tile height (an opened definition) and panel height all move the outline.
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [panel, anchorId]);
  return geometry;
}
