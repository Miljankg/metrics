import {
  type Direction,
  type Fact,
  formatValue,
  type ManifestMetric,
  type SeriesPoint,
  type Tiers,
  type TimeGrain,
} from '@metrics/core';
import {
  AGGREGATE_LABEL,
  aggregateLabel,
  axisScale,
  bucketLabel,
  type ChartColors,
} from './history.ts';
import type { ItemLink, TrendBucket } from './metric-page.ts';
import { type TierTone, tierTone } from './tier.ts';

// ECharts options of a metric's page (020): the trend over the benchmark bands, and every item of
// the period. Pure (data in, option out), so the geometry and wording are unit-tested.

export interface PageColors extends ChartColors {
  status: Record<TierTone, string>;
}

/** A benchmark level as a value range in the chart's unit (`to` null = open-ended). */
export interface Band {
  label: string;
  from: number;
  to: number | null;
  tone: TierTone;
}

/** The tier scale as value ranges, best level first, in the chart's unit (`divisor`). */
export function tierBands(tiers: Pick<Tiers, 'levels'>, direction: Direction, divisor = 1): Band[] {
  const count = tiers.levels.length;
  return tiers.levels.map((level, i) => {
    const own = level.threshold;
    const previous = tiers.levels[i - 1]?.threshold;
    const [from, to] =
      direction === 'higher_is_better'
        ? [own ?? 0, previous ?? null]
        : [previous ?? 0, own ?? null];
    return {
      label: level.label,
      from: from / divisor,
      to: to === null ? null : to / divisor,
      tone: tierTone(i, count),
    };
  });
}

const BAND_ALPHA = 0.1;

/** The next round number at or above a value (1, 2, 2.5, 5 × 10ⁿ), so the top tick is clean. */
export function niceCeil(value: number): number {
  if (!(value > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= value) ?? 10;
  return step * power;
}
/** `#rrggbb` with an alpha, for the faint band fills. */
const withAlpha = (hex: string, alpha: number) =>
  /^#[0-9a-f]{6}$/i.test(hex)
    ? `${hex}${Math.round(alpha * 255)
        .toString(16)
        .padStart(2, '0')}`
    : hex;

const AXIS_LABEL = (colors: ChartColors) => ({ color: colors.muted, fontSize: 11 });

/** The trend: the aggregate per bucket, the rated statistic, the benchmark bands and the period. */
export function trendOption(
  buckets: readonly TrendBucket[],
  metric: ManifestMetric,
  grain: TimeGrain,
  colors: PageColors,
) {
  const points: SeriesPoint[] = buckets.flatMap((b) => [
    { start: b.start, value: b.value, count: b.count },
    { start: b.start, value: b.rated, count: b.count },
  ]);
  const scale = axisScale(points, metric);
  const values = points.flatMap((p) => (p.value === null ? [] : [p.value / scale.divisor]));
  const top = niceCeil(Math.max(1, ...values) * 1.05);
  const bands = metric.tiers ? tierBands(metric.tiers, metric.direction, scale.divisor) : [];
  const first = buckets.findIndex((b) => b.current);
  const labels = buckets.map((b) => bucketLabel(b.start, grain).replace('Week of ', ''));
  const ratedKind = metric.tiers?.aggregate;
  const hasRated = buckets.some((b) => b.rated !== null);
  const fmt = (v: number) =>
    scale.suffix ? `${+v.toFixed(1)} ${scale.suffix}` : v.toLocaleString();

  return {
    animation: false,
    grid: { left: 8, right: 16, top: 12, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category' as const,
      data: labels,
      boundaryGap: false,
      axisLine: { lineStyle: { color: colors.grid } },
      axisTick: { show: false },
      axisLabel: { ...AXIS_LABEL(colors), hideOverlap: true },
    },
    yAxis: {
      type: 'value' as const,
      min: 0,
      max: top,
      splitNumber: 4,
      splitLine: { lineStyle: { color: colors.grid, width: 1, type: 'solid' as const } },
      axisLabel: { ...AXIS_LABEL(colors), formatter: (v: number) => fmt(v) },
    },
    tooltip: {
      trigger: 'axis' as const,
      axisPointer: { type: 'line' as const, lineStyle: { color: colors.muted, width: 1 } },
      backgroundColor: colors.surface,
      borderColor: colors.grid,
      textStyle: { color: colors.ink, fontSize: 12 },
      formatter: (items: { dataIndex: number }[]) => {
        const bucket = buckets[items[0]?.dataIndex ?? -1];
        if (!bucket) return '';
        const show = (v: number | null) => (v === null ? '—' : formatAmount(v, metric));
        const rated =
          hasRated && ratedKind
            ? `<br/>${AGGREGATE_LABEL[ratedKind]} <b>${show(bucket.rated)}</b>`
            : '';
        return `${bucketLabel(bucket.start, grain)}<br/>${aggregateLabel(metric)} <b>${show(bucket.value)}</b>${rated}<br/>${bucket.count.toLocaleString()} ${metric.itemNoun}`;
      },
    },
    series: [
      {
        type: 'line' as const,
        name: aggregateLabel(metric),
        data: buckets.map((b) => (b.value === null ? null : b.value / scale.divisor)),
        connectNulls: false,
        symbol: 'circle',
        symbolSize: 7,
        lineStyle: { width: 2, color: colors.accent },
        itemStyle: { color: colors.accent, borderColor: colors.surface, borderWidth: 2 },
        z: 3,
        markArea: {
          silent: true,
          data: [
            ...bands.map((band) => [
              {
                yAxis: band.from,
                itemStyle: { color: withAlpha(colors.status[band.tone], BAND_ALPHA) },
              },
              { yAxis: Math.min(band.to ?? top, top) },
            ]),
            ...(first >= 0
              ? [
                  [
                    { xAxis: labels[first], itemStyle: { color: withAlpha(colors.accent, 0.06) } },
                    { xAxis: labels.at(-1) },
                  ],
                ]
              : []),
          ],
        },
      },
      ...(hasRated
        ? [
            {
              type: 'line' as const,
              name: ratedKind ? AGGREGATE_LABEL[ratedKind] : 'Rated',
              data: buckets.map((b) => (b.rated === null ? null : b.rated / scale.divisor)),
              connectNulls: false,
              symbol: 'none',
              lineStyle: { width: 1.5, color: colors.muted },
              z: 2,
            },
          ]
        : []),
    ],
  };
}

/** "8.0 d", "37 min", "58 lines", "22%". */
export function formatAmount(value: number, metric: Pick<ManifestMetric, 'unit'>): string {
  const shown = formatValue(value, metric.unit);
  return shown.unit ? `${shown.value} ${shown.unit}` : shown.value;
}

const localDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

/** Above this ratio between the largest and smallest positive value, use a log axis. */
export const LOG_RATIO = 50;

/**
 * Every item of the period: one dot at its time and value (log axis when values span orders of
 * magnitude), with lines at the aggregate and the rated statistic.
 */
export function itemsOption(
  facts: readonly Fact[],
  links: readonly ItemLink[],
  metric: ManifestMetric,
  lines: { label: string; value: number | null; color: 'accent' | 'muted' }[],
  colors: PageColors,
) {
  const scale = axisScale(
    facts.map((f) => ({ start: new Date(f.ts), value: f.value, count: 1 })),
    metric,
  );
  const positive = facts.map((f) => f.value).filter((v) => v > 0);
  const lo = Math.min(...positive);
  const hi = Math.max(...positive);
  const log = positive.length > 1 && hi / lo > LOG_RATIO;
  const floor = log ? lo / 2 : 0;
  // Durations read best as durations at every tick of a log axis ("1.4 min", "2.4 h", "10 d").
  const fmt = (v: number) =>
    metric.unit === 'hours'
      ? formatAmount(v * scale.divisor, metric)
      : scale.suffix
        ? `${+v.toPrecision(2)} ${scale.suffix}`
        : v.toLocaleString();

  return {
    animation: false,
    grid: { left: 8, right: 24, top: 12, bottom: 8, containLabel: true },
    xAxis: {
      type: 'time' as const,
      axisLine: { lineStyle: { color: colors.grid } },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: {
        ...AXIS_LABEL(colors),
        hideOverlap: true,
        formatter: (v: number) => localDay.format(new Date(v)),
      },
    },
    yAxis: {
      type: log ? ('log' as const) : ('value' as const),
      ...(log ? { min: floor / scale.divisor, logBase: 10 } : { min: 0 }),
      splitLine: { lineStyle: { color: colors.grid, width: 1, type: 'solid' as const } },
      axisLabel: { ...AXIS_LABEL(colors), formatter: (v: number) => fmt(v) },
    },
    tooltip: {
      trigger: 'item' as const,
      backgroundColor: colors.surface,
      borderColor: colors.grid,
      textStyle: { color: colors.ink, fontSize: 12 },
      formatter: (item: { dataIndex: number }) => {
        const fact = facts[item.dataIndex];
        const link = links[item.dataIndex];
        if (!fact || !link) return '';
        return `${link.label}<br/><b>${formatAmount(fact.value, metric)}</b> · ${localDay.format(new Date(fact.ts))}${link.url ? '<br/>Click to open' : ''}`;
      },
    },
    series: [
      {
        type: 'scatter' as const,
        name: metric.itemNoun,
        data: facts.map((f) => [
          new Date(f.ts).getTime(),
          Math.max(f.value, floor) / scale.divisor,
        ]),
        symbolSize: 7,
        itemStyle: {
          color: colors.accent,
          opacity: 0.55,
          borderColor: colors.surface,
          borderWidth: 1,
        },
        emphasis: { itemStyle: { opacity: 1 }, scale: 1.4 },
        markLine: {
          silent: true,
          symbol: 'none',
          label: { position: 'insideEndTop' as const, color: colors.ink, fontSize: 11 },
          data: lines
            .filter((l) => l.value !== null)
            .map((l, i) => ({
              name: l.label,
              yAxis: Math.max(l.value ?? 0, floor) / scale.divisor,
              // The first line's label below it, the next above, so two close lines stay legible.
              label: {
                formatter: `${l.label} ${formatAmount(l.value ?? 0, metric)}`,
                position: i === 0 ? ('insideEndBottom' as const) : ('insideEndTop' as const),
              },
              lineStyle: {
                color: l.color === 'accent' ? colors.accent : colors.muted,
                width: l.color === 'accent' ? 2 : 1.5,
                type: 'solid' as const,
              },
            })),
        },
      },
    ],
  };
}
