import {
  bucketStart,
  type Fact,
  formatValue,
  inPeriod,
  type ManifestMetric,
  type Period,
  type SeriesPoint,
  type TimeGrain,
} from '@metrics/core';

// Pure helpers for the history panel: labels, the table rows and the ECharts option. Kept free of
// React and ECharts so they are unit-tested directly.

const dayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

export const AGGREGATE_LABEL: Record<ManifestMetric['aggregate'], string> = {
  count: 'Total',
  median: 'Median',
  mean: 'Average',
  p75: 'P75',
  per_day: 'Per day',
  per_week: 'Per week',
};

/** How the headline number is described: "Median", "Total", "Average", or "Rate" for ratios. */
export function aggregateLabel(metric: Pick<ManifestMetric, 'aggregate' | 'unit'>): string {
  return metric.unit === 'ratio' ? 'Rate' : AGGREGATE_LABEL[metric.aggregate];
}

export function bucketLabel(start: Date, grain: TimeGrain): string {
  const day = dayFormat.format(start);
  return grain === 'week' ? `Week of ${day}` : day;
}

export function formatPoint(point: SeriesPoint, metric: ManifestMetric): string {
  const { value, unit } = formatValue(point.value, metric.unit);
  return unit ? `${value} ${unit}` : value;
}

/** Grains the metric supports that can be drawn over time (`item` is a per-item view, M7). */
export function timeGrains(metric: Pick<ManifestMetric, 'grains'>): TimeGrain[] {
  return metric.grains.filter((g): g is TimeGrain => g === 'day' || g === 'week');
}

/** Below this share of days with a value, a daily line is mostly gaps: show weeks instead. */
export const SPARSE_DAYS = 0.5;

/** The share of the period's days that have at least one fact (0 to 1). */
export function filledDayShare(facts: readonly Fact[], period: Period): number {
  if (period.days <= 0) return 1;
  const days = new Set(
    facts
      .filter((f) => inPeriod(f.ts, period))
      .map((f) => bucketStart(new Date(f.ts), 'day').getTime()),
  );
  return Math.min(1, days.size / Math.ceil(period.days));
}

/**
 * Daily up to a month, weekly beyond — unless the metric only supports one of them, or most days
 * of the period have no value (#28: PRs that ship in releases land on a few days only).
 */
export function defaultGrain(
  metric: ManifestMetric,
  periodDays: number,
  filledShare = 1,
): TimeGrain | null {
  const grains = timeGrains(metric);
  const daily = periodDays <= 31 && filledShare >= SPARSE_DAYS;
  const preferred: TimeGrain = daily ? 'day' : 'week';
  return grains.includes(preferred) ? preferred : (grains[0] ?? null);
}

/**
 * One unit for the whole value axis, chosen from the largest value, so ticks are clean numbers
 * (0 / 2 / 4 d) instead of a mix of minutes, hours and days.
 */
export function axisScale(
  points: readonly SeriesPoint[],
  metric: ManifestMetric,
): { divisor: number; suffix: string } {
  if (metric.unit === 'count') return { divisor: 1, suffix: '' };
  if (metric.unit === 'lines') return { divisor: 1, suffix: 'lines' };
  if (metric.unit === 'ratio') return { divisor: 0.01, suffix: '%' };
  const max = Math.max(0, ...points.map((p) => p.value ?? 0));
  if (max < 1) return { divisor: 1 / 60, suffix: 'min' };
  if (max < 48) return { divisor: 1, suffix: 'h' };
  return { divisor: 24, suffix: 'd' };
}

export interface ChartColors {
  accent: string;
  surface: string;
  grid: string;
  muted: string;
  ink: string;
}

/** ECharts option for one metric's history: a single 2px line, gaps where a bucket is empty. */
export function historyOption(
  points: readonly SeriesPoint[],
  metric: ManifestMetric,
  grain: TimeGrain,
  colors: ChartColors,
) {
  const scale = axisScale(points, metric);
  return {
    animation: false,
    grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category' as const,
      data: points.map((p) => bucketLabel(p.start, grain).replace('Week of ', '')),
      boundaryGap: false,
      axisLine: { lineStyle: { color: colors.grid } },
      axisTick: { show: false },
      axisLabel: { color: colors.muted, fontSize: 11, hideOverlap: true },
    },
    yAxis: {
      type: 'value' as const,
      min: 0,
      splitNumber: 4,
      splitLine: { lineStyle: { color: colors.grid, width: 1, type: 'solid' as const } },
      axisLabel: {
        color: colors.muted,
        fontSize: 11,
        formatter: (v: number) => (scale.suffix ? `${v} ${scale.suffix}` : v.toLocaleString()),
      },
    },
    tooltip: {
      trigger: 'axis' as const,
      axisPointer: {
        type: 'line' as const,
        lineStyle: { color: colors.muted, width: 1, type: 'solid' as const },
      },
      backgroundColor: colors.surface,
      borderColor: colors.grid,
      textStyle: { color: colors.ink, fontSize: 12 },
      formatter: (items: { dataIndex: number }[]) => {
        const point = points[items[0]?.dataIndex ?? -1];
        if (!point) return '';
        const noun = `${point.count.toLocaleString()} ${metric.itemNoun}`;
        return `${bucketLabel(point.start, grain)}<br/><b>${formatPoint(point, metric)}</b> ${aggregateLabel(metric).toLowerCase()} · ${noun}`;
      },
    },
    series: [
      {
        type: 'line' as const,
        name: metric.name,
        data: points.map((p) => (p.value === null ? null : p.value / scale.divisor)),
        connectNulls: false,
        showSymbol: points.length <= 60,
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: {
          width: 2,
          color: colors.accent,
          cap: 'round' as const,
          join: 'round' as const,
        },
        itemStyle: { color: colors.accent, borderColor: colors.surface, borderWidth: 2 },
        emphasis: { scale: 1.25 },
      },
    ],
  };
}
