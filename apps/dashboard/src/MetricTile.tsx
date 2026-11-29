import {
  aggregate,
  type Fact,
  formatValue,
  inPeriod,
  type ManifestMetric,
  type Period,
} from '@metrics/core';
import { useId } from 'react';
import { AGGREGATE_LABEL } from './history.ts';

interface MetricTileProps {
  metric: ManifestMetric;
  facts: readonly Fact[];
  period: Period;
  /** e.g. "last 30 days" */
  periodLabel: string;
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
  historyId,
  historyOpen = false,
  onToggleHistory,
}: MetricTileProps) {
  const titleId = useId();
  const values = facts.filter((f) => inPeriod(f.ts, period)).map((f) => f.value);
  const result = aggregate(metric.aggregate, values);
  const shown = formatValue(result, metric.unit);

  return (
    <article
      aria-labelledby={titleId}
      className={`flex flex-col gap-2 rounded-xl border bg-card px-4 pt-3.5 pb-3 ${
        historyOpen ? 'border-accent' : 'border-black/10 dark:border-white/10'
      }`}
    >
      <h2 id={titleId} className="m-0 text-[13px] font-medium text-ink-2">
        {metric.name}
      </h2>
      <p className="m-0 flex items-baseline gap-1">
        <span className="text-[28px] leading-tight font-semibold tracking-tight">
          {shown.value}
        </span>
        {shown.unit && <span className="text-[13px] font-medium text-ink-2">{shown.unit}</span>}
      </p>
      <p className="m-0 text-[12.5px] text-muted">
        {AGGREGATE_LABEL[metric.aggregate]} · {periodLabel} ·{' '}
        {values.length === 0
          ? `No ${metric.itemNoun} in period`
          : `based on ${values.length.toLocaleString()} ${metric.itemNoun}`}
      </p>
      <p className="m-0 text-[12.5px] text-muted">{metric.description}</p>
      {historyId && onToggleHistory && (
        <button
          type="button"
          aria-expanded={historyOpen}
          aria-controls={historyOpen ? historyId : undefined}
          onClick={onToggleHistory}
          className="mt-1 self-start rounded-md px-0 text-[12.5px] font-medium text-accent hover:underline"
        >
          {historyOpen ? 'Hide history' : 'Show history'}
        </button>
      )}
    </article>
  );
}
