import {
  aggregate,
  type Fact,
  formatValue,
  type ManifestMetric,
  type Period,
  periodDays,
  type Verdict,
} from '@metrics/core';
import { ChevronRightIcon } from 'lucide-react';
import { useId } from 'react';
import { MetricInfo } from '@/components/MetricInfo.tsx';
import { Sparkline } from '@/components/Sparkline.tsx';
import { SubtleNumber } from '@/components/SubtleNumber.tsx';
import { TierTrack } from '@/components/TierTrack.tsx';
import { describeComparison, partialNote, valuesIn } from './comparison.ts';
import { AGGREGATE_LABEL, aggregateLabel, bucketLabel, formatPoint } from './history.ts';
import { describeTier } from './tier.ts';
import { type TrendPoint, tierPosition, trendPoints } from './tile.ts';

/** The change badge: direction × whether up is good (dataviz stat-tile contract). */
const VERDICT_BADGE: Record<Verdict, string> = {
  better: 'bg-good/10 text-good',
  worse: 'bg-bad/10 text-bad',
  unchanged: 'bg-muted text-ink-2',
  neutral: 'bg-muted text-ink-2',
};

/** DOM id of a metric's tile; the history panel anchors to it. */
export const tileId = (metricId: string) => `tile-${metricId}`;

/**
 * An open tile's border is drawn by the history panel's outline (see tab-outline.ts), which joins
 * tile and panel into one shape; the tile keeps the space of its border so nothing moves.
 */
const OPEN_TILE = 'border-transparent bg-clip-padding';

interface MetricTileProps {
  metric: ManifestMetric;
  facts: readonly Fact[];
  period: Period;
  /** e.g. "last 30 days" */
  periodLabel: string;
  /** Since when the data is complete (manifest `coverageStart`). */
  coverageStart?: string;
  /** Extra context, e.g. a filter this metric ignores. */
  note?: string;
  /** Id of the history panel this tile opens; omit when the metric has no time grain. */
  historyId?: string;
  historyOpen?: boolean;
  onToggleHistory?: () => void;
}

/**
 * One metric as a stat tile: label, value, change, weekly trend and tier, then the basis.
 * Everything shown comes from the manifest (FR-008). The whole tile opens the history.
 */
export function MetricTile({
  metric,
  facts,
  period,
  periodLabel,
  coverageStart,
  note,
  historyId,
  historyOpen = false,
  onToggleHistory,
}: MetricTileProps) {
  const titleId = useId();
  const values = valuesIn(facts, period);
  // A period reaching before the collected data has no full previous period either: one note.
  const partial = partialNote(period, coverageStart);
  const comparison = partial ? null : describeComparison(metric, facts, period, coverageStart);
  const result = aggregate(metric.aggregate, values, periodDays(period));
  const shown = formatValue(result, metric.unit);
  const tier = describeTier(metric, values, periodDays(period));
  const marker =
    tier && metric.tiers
      ? tierPosition(metric.tiers, metric.direction, tier.rated, tier.index)
      : null;
  const trend = trendPoints(metric, facts, period, coverageStart);
  const opens = Boolean(historyId && onToggleHistory);

  const describeWeek = (point: TrendPoint) =>
    `${bucketLabel(point.start, 'week')} · ${point.value === null ? '—' : formatPoint(point, metric)} · ${point.count.toLocaleString()} ${metric.itemNoun}`;

  return (
    <article
      id={tileId(metric.id)}
      aria-labelledby={titleId}
      className={`relative flex flex-col gap-2.5 rounded-xl border bg-card px-4 pt-3.5 pb-3 transition-[border-color,box-shadow] duration-(--duration-fast) ${
        historyOpen ? OPEN_TILE : 'border-border'
      } ${
        opens && !historyOpen
          ? 'hover:border-foreground/20 hover:shadow-sm has-[[data-tile-action]:focus-visible]:ring-3 has-[[data-tile-action]:focus-visible]:ring-ring/50'
          : ''
      }`}
    >
      <header className="flex items-start justify-between gap-2">
        <h3 id={titleId} className="m-0 text-[13px] font-medium text-ink-2">
          {metric.name}
          {/* One tile per value of a split definition: say which metric it is. */}
          {metric.split && (
            <>
              {' · '}
              <span className="font-normal text-muted-foreground">{metric.split.metric}</span>
            </>
          )}
        </h3>
        <MetricInfo metric={metric} />
      </header>

      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <p className="m-0 flex items-baseline gap-1">
          <SubtleNumber
            text={shown.value}
            value={result}
            className="text-[30px] leading-none font-semibold tracking-tight"
          />
          {shown.unit && <span className="text-[14px] font-medium text-ink-2">{shown.unit}</span>}
        </p>
        {comparison?.kind === 'change' && (
          <p className="m-0 flex items-baseline gap-1.5 text-[12px]">
            <span className="sr-only">{comparison.label}</span>
            <span
              aria-hidden="true"
              className={`rounded-md px-1.5 py-0.5 font-semibold ${VERDICT_BADGE[comparison.verdict]}`}
            >
              {comparison.arrow} {comparison.amount}
            </span>
            <span aria-hidden="true" className="text-muted-foreground">
              vs previous {period.days} days
            </span>
          </p>
        )}
      </div>

      {trend && (
        <Sparkline
          points={trend}
          tooltip={describeWeek}
          label={`${AGGREGATE_LABEL[metric.aggregate]} by week, last ${trend.length} weeks`}
          onClick={opens ? onToggleHistory : undefined}
        />
      )}

      {tier && marker && (
        <div className="flex flex-col gap-1.5">
          <TierTrack count={tier.count} index={tier.index} tone={tier.tone} at={marker.at} />
          <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
            <span className="font-medium text-foreground">{tier.label}</span>
            <span className="sr-only">
              , level {tier.index + 1} of {tier.count}
            </span>
            <span className="whitespace-nowrap text-muted-foreground">
              {tier.framework}
              {tier.basis && ` · ${tier.basis}`}
            </span>
          </p>
        </div>
      )}

      {comparison?.kind === 'note' && (
        <p className="m-0 text-[12px] text-muted-foreground">{comparison.text}</p>
      )}
      {partial && <p className="m-0 text-[12px] text-muted-foreground">{partial}</p>}
      {note && <p className="m-0 text-[12px] text-muted-foreground">{note}</p>}

      <footer className="mt-auto flex items-end justify-between gap-2 border-t border-border/60 pt-2.5 text-[12px] text-muted-foreground">
        <p className="m-0">
          {aggregateLabel(metric)} · {periodLabel} ·{' '}
          {values.length === 0
            ? `No ${metric.itemNoun} in period`
            : `${values.length.toLocaleString()} ${metric.itemNoun}`}
        </p>
        {opens && (
          <button
            type="button"
            data-tile-action
            aria-label={historyOpen ? 'Hide history' : 'Show history'}
            aria-expanded={historyOpen}
            aria-controls={historyOpen ? historyId : undefined}
            onClick={onToggleHistory}
            // Stretched over the whole tile, so a click anywhere opens the history.
            className="flex shrink-0 items-center gap-0.5 font-medium whitespace-nowrap text-primary outline-none after:absolute after:inset-0 after:rounded-xl after:content-['']"
          >
            {historyOpen ? 'Hide history' : 'History'}
            <ChevronRightIcon
              aria-hidden="true"
              className={`size-3.5 transition-transform duration-(--duration-fast) ${historyOpen ? 'rotate-90' : ''}`}
            />
          </button>
        )}
      </footer>
    </article>
  );
}
