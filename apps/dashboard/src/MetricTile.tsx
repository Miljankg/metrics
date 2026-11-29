import {
  aggregate,
  type Fact,
  formatValue,
  inPeriod,
  lastNDays,
  type ManifestMetric,
} from '@metrics/core';
import { useId } from 'react';

const PERIOD_DAYS = 30;
const AGGREGATE_LABEL: Record<ManifestMetric['aggregate'], string> = {
  count: 'Total',
  median: 'Median',
};

interface MetricTileProps {
  metric: ManifestMetric;
  facts: readonly Fact[];
  now: Date;
}

/** One metric's number for the last 30 days. Everything shown comes from the manifest (FR-008). */
export function MetricTile({ metric, facts, now }: MetricTileProps) {
  const titleId = useId();
  const period = lastNDays(now, PERIOD_DAYS);
  const values = facts.filter((f) => inPeriod(f.ts, period)).map((f) => f.value);
  const result = aggregate(metric.aggregate, values);
  const shown = formatValue(result, metric.unit);

  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col gap-2 rounded-xl border border-black/10 bg-card px-4 pt-3.5 pb-3 dark:border-white/10"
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
        {AGGREGATE_LABEL[metric.aggregate]} · last {PERIOD_DAYS} days ·{' '}
        {values.length === 0
          ? `No ${metric.itemNoun} in period`
          : `based on ${values.length.toLocaleString()} ${metric.itemNoun}`}
      </p>
      <p className="m-0 text-[12.5px] text-muted">{metric.description}</p>
    </article>
  );
}
