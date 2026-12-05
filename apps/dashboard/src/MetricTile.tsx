import {
  aggregate,
  type Fact,
  formatValue,
  type ManifestMetric,
  type Period,
  periodDays,
  type Verdict,
} from '@metrics/core';
import { ChevronRightIcon, CircleCheckIcon } from 'lucide-react';
import { useId } from 'react';
import { MetricInfo } from '@/components/MetricInfo.tsx';
import { Sparkline } from '@/components/Sparkline.tsx';
import { StageBar, type StageBarProps } from '@/components/StageBar.tsx';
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
  /** e.g. "last 30 days" — said once in the page header; read out here for screen readers. */
  periodLabel: string;
  /** Since when the data is complete (manifest `coverageStart`). */
  coverageStart?: string;
  /** Extra context, e.g. a filter this metric ignores. */
  note?: string;
  /** Id of the history panel this tile opens; omit when the metric has no time grain. */
  historyId?: string;
  historyOpen?: boolean;
  onToggleHistory?: () => void;
  /**
   * `headline`: the group's main metric (019), larger, spanning two columns, with where its time goes.
   * `tile` (default): one row of the group's grid, its parts lined up with the other tiles'.
   */
  variant?: 'tile' | 'headline';
  /** CSS colour of the swatch before the name: this metric's colour in the headline's stage bar. */
  swatch?: string;
  /** The headline's stage bar; null when its items have no complete stages in the period. */
  stages?: StageBarProps | null;
  /** The title's heading level: 4 under a group heading (019), else 3. */
  headingLevel?: 3 | 4;
}

/**
 * One metric as a stat tile: label, value, change, weekly trend and tier, then the basis.
 * Everything shown comes from the manifest (FR-008). The whole tile opens the history.
 *
 * A tile is five rows of its grid (header, value, trend, details, footer) as a CSS subgrid, so the
 * parts line up across a row of tiles even when a change badge wraps (#31).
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
  variant = 'tile',
  swatch,
  stages,
  headingLevel = 3,
}: MetricTileProps) {
  const titleId = useId();
  const Heading = headingLevel === 4 ? 'h4' : 'h3';
  const headline = variant === 'headline';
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
  const empty = values.length === 0;

  const describeWeek = (point: TrendPoint) =>
    `${bucketLabel(point.start, 'week')} · ${point.value === null ? '—' : formatPoint(point, metric)} · ${point.count.toLocaleString()} ${metric.itemNoun}`;

  const notes = [
    comparison?.kind === 'note' ? comparison.text : null,
    partial,
    note ?? null,
  ].filter((text): text is string => text !== null);

  return (
    <article
      id={tileId(metric.id)}
      aria-labelledby={titleId}
      className={`relative rounded-xl border bg-card px-4 pt-3.5 pb-3 transition-[border-color,box-shadow] duration-(--duration-fast) ${
        headline
          ? 'flex flex-col gap-4 sm:col-span-2 lg:row-span-10'
          : 'row-span-5 grid grid-rows-subgrid gap-y-2.5'
      } ${historyOpen ? OPEN_TILE : 'border-border'} ${
        opens && !historyOpen
          ? 'hover:border-foreground/20 hover:shadow-sm has-[[data-tile-action]:focus-visible]:ring-3 has-[[data-tile-action]:focus-visible]:ring-ring/50'
          : ''
      }`}
    >
      <header className="flex items-start justify-between gap-2">
        <Heading
          id={titleId}
          className={`m-0 flex items-center gap-1.5 ${headline ? 'text-base font-semibold text-foreground' : 'text-sm font-medium text-ink-2'}`}
        >
          {swatch && (
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-[2px]"
              style={{ background: swatch }}
            />
          )}
          <span>
            {metric.name}
            {/* One tile per value of a split definition: say which metric it is. */}
            {metric.split && (
              <>
                {' · '}
                <span className="font-normal text-muted-foreground">{metric.split.metric}</span>
              </>
            )}
          </span>
        </Heading>
        <MetricInfo metric={metric} />
      </header>

      {empty ? (
        <p className="m-0 flex items-center gap-2 self-center text-sm text-ink-2">
          <CircleCheckIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          No {metric.itemNoun} in this period
        </p>
      ) : (
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <p className="m-0 flex items-baseline gap-1">
            <SubtleNumber
              text={shown.value}
              value={result}
              className={`${headline ? 'text-4xl' : 'text-3xl'} leading-none font-semibold tracking-tight`}
            />
            {shown.unit && (
              <span className={`${headline ? 'text-lg' : 'text-base'} font-medium text-ink-2`}>
                {shown.unit}
              </span>
            )}
          </p>
          {comparison?.kind === 'change' && (
            <p className="m-0 text-xs">
              <span className="sr-only">{comparison.label}</span>
              <span
                aria-hidden="true"
                title={comparison.label}
                className={`rounded-md px-1.5 py-0.5 font-semibold whitespace-nowrap ${VERDICT_BADGE[comparison.verdict]}`}
              >
                {comparison.arrow} {comparison.amount}
              </span>
            </p>
          )}
        </div>
      )}

      {trend ? (
        <Sparkline
          points={trend}
          tooltip={describeWeek}
          label={`${AGGREGATE_LABEL[metric.aggregate]} by week, last ${trend.length} weeks`}
          onClick={opens ? onToggleHistory : undefined}
          className={headline ? 'min-h-16 flex-1' : undefined}
        />
      ) : (
        <span aria-hidden="true" />
      )}

      <div className="flex flex-col gap-1.5">
        {tier && marker && (
          <>
            <TierTrack count={tier.count} index={tier.index} tone={tier.tone} at={marker.at} />
            <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-xs">
              <span className="font-medium text-foreground">{tier.label}</span>
              <span className="sr-only">
                , level {tier.index + 1} of {tier.count}
              </span>
              <span className="whitespace-nowrap text-muted-foreground">
                {tier.framework}
                {tier.basis && ` · ${tier.basis}`}
              </span>
            </p>
          </>
        )}
        {notes.map((text) => (
          <p key={text} className="m-0 text-xs text-muted-foreground">
            {text}
          </p>
        ))}
        {headline && stages && (
          <div className="mt-2">
            <StageBar {...stages} />
          </div>
        )}
      </div>

      <footer className="mt-auto flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
        <p className="m-0">
          {aggregateLabel(metric)}
          <span className="sr-only">, {periodLabel}</span>
          {!empty && ` · ${values.length.toLocaleString()} ${metric.itemNoun}`}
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
