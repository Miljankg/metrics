import {
  aggregate,
  type Fact,
  formatValue,
  type ManifestMetric,
  type Period,
  periodDays,
  type Verdict,
} from '@metrics/core';
import { useId } from 'react';
import { SubtleNumber } from '@/components/SubtleNumber.tsx';
import { Button } from '@/components/ui/button.tsx';
import { describeComparison, partialNote, valuesIn } from './comparison.ts';
import { aggregateLabel } from './history.ts';
import { describeScale, describeTier, scaleSource, type TierTone } from './tier.ts';

const TONE_FILL: Record<TierTone, string> = {
  good: 'bg-status-good',
  warn: 'bg-status-warn',
  critical: 'bg-status-critical',
};

const VERDICT_COLOR: Record<Verdict, string> = {
  better: 'text-good',
  worse: 'text-bad',
  unchanged: 'text-muted-foreground',
  neutral: 'text-ink-2',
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

/** One metric's number for the period. Everything shown comes from the manifest (FR-008). */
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
  const scale = describeScale(metric);

  return (
    <article
      id={tileId(metric.id)}
      aria-labelledby={titleId}
      className={`relative flex flex-col gap-2 rounded-xl border bg-card px-4 pt-3.5 pb-3 ${
        historyOpen ? OPEN_TILE : 'border-border'
      }`}
    >
      <h3 id={titleId} className="m-0 text-[13px] font-medium text-ink-2">
        {metric.name}
      </h3>
      <p className="m-0 flex items-baseline gap-1">
        <SubtleNumber
          text={shown.value}
          value={result}
          className="text-[28px] leading-tight font-semibold tracking-tight"
        />
        {shown.unit && <span className="text-[13px] font-medium text-ink-2">{shown.unit}</span>}
      </p>
      {tier && (
        <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
          <span aria-hidden="true" className="flex gap-0.5">
            {Array.from({ length: tier.count }, (_, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed positions on a scale
                key={i}
                className={`h-1.5 w-3.5 rounded-full ${
                  i === tier.index ? TONE_FILL[tier.tone] : 'bg-black/10 dark:bg-white/15'
                }`}
              />
            ))}
          </span>
          <span className="font-medium text-foreground">{tier.label}</span>
          <span className="sr-only">
            , level {tier.index + 1} of {tier.count}
          </span>
          <span className="whitespace-nowrap text-muted-foreground">
            {tier.framework}
            {tier.basis && ` · ${tier.basis}`}
          </span>
        </p>
      )}
      <p className="m-0 text-[12.5px] text-muted-foreground">
        {aggregateLabel(metric)} · {periodLabel} ·{' '}
        {values.length === 0
          ? `No ${metric.itemNoun} in period`
          : `based on ${values.length.toLocaleString()} ${metric.itemNoun}`}
      </p>
      {comparison?.kind === 'change' && (
        <p className="m-0 text-[12.5px]">
          <span className="sr-only">{comparison.label}</span>
          <span aria-hidden="true" className={`font-semibold ${VERDICT_COLOR[comparison.verdict]}`}>
            {comparison.arrow} {comparison.amount}
          </span>{' '}
          <span aria-hidden="true" className="text-muted-foreground">
            vs previous {period.days} days
          </span>
        </p>
      )}
      {comparison?.kind === 'note' && (
        <p className="m-0 text-[12.5px] text-muted-foreground">{comparison.text}</p>
      )}
      {partial && <p className="m-0 text-[12.5px] text-muted-foreground">{partial}</p>}
      {note && <p className="m-0 text-[12.5px] text-muted-foreground">{note}</p>}
      <details className="text-[12.5px] text-muted-foreground">
        <summary className="cursor-pointer text-ink-2">Definition</summary>
        <p className="m-0 mt-1">{metric.description}</p>
        {scale && metric.tiers && (
          <p className="m-0 mt-1">
            Tiers ({scaleSource(metric)}): {scale}.{' '}
            <a
              href={metric.tiers.reference.url}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-black/20 underline-offset-2 hover:text-ink-2 dark:decoration-white/25"
            >
              Source
            </a>
          </p>
        )}
      </details>
      {metric.references && (
        <p className="m-0 flex flex-wrap gap-x-2 text-[12px] text-muted-foreground">
          {metric.references.map((ref) => (
            <a
              key={ref.url + ref.name}
              href={ref.url}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-black/20 underline-offset-2 hover:text-ink-2 dark:decoration-white/25"
            >
              {ref.framework}: {ref.name}
            </a>
          ))}
        </p>
      )}
      {historyId && onToggleHistory && (
        <Button
          variant="link"
          aria-expanded={historyOpen}
          aria-controls={historyOpen ? historyId : undefined}
          onClick={onToggleHistory}
          className="mt-1 h-auto self-start px-0 py-0 text-[12.5px] underline-offset-2"
        >
          {historyOpen ? 'Hide history' : 'Show history'}
        </Button>
      )}
    </article>
  );
}
