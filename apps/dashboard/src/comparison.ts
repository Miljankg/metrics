import {
  aggregate,
  compare,
  type Fact,
  formatValue,
  inPeriod,
  type ManifestMetric,
  type Period,
  periodDays,
  previousPeriod,
  type Verdict,
} from '@metrics/core';

// What a tile says about the previous period. Pure, so every wording is unit-tested.

export type ComparisonView =
  | { kind: 'change'; arrow: '↑' | '↓' | '→'; amount: string; verdict: Verdict; label: string }
  | { kind: 'note'; text: string };

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

/** A change of 1000% or more is shown as the absolute difference instead. */
export const ABSOLUTE_FROM = 10;

/** Values of the facts inside a period. */
export const valuesIn = (facts: readonly Fact[], period: Period) =>
  facts.filter((f) => inPeriod(f.ts, period)).map((f) => f.value);

export function describeComparison(
  metric: ManifestMetric,
  facts: readonly Fact[],
  period: Period,
  coverageStart?: string,
): ComparisonView | null {
  const current = aggregate(metric.aggregate, valuesIn(facts, period), periodDays(period));
  if (current === null) return null;
  const previous = previousPeriod(period);
  const against = `vs previous ${period.days} days`;

  if (coverageStart && previous.start < new Date(coverageStart)) {
    return {
      kind: 'note',
      text: `No comparison: data starts ${shortDate.format(new Date(coverageStart))}`,
    };
  }
  const previousValues = valuesIn(facts, previous);
  if (previousValues.length === 0) {
    return { kind: 'note', text: `No ${metric.itemNoun} in the previous ${period.days} days` };
  }
  const change = compare(
    current,
    aggregate(metric.aggregate, previousValues, periodDays(previous)),
    metric.direction,
  );
  if (!change) return null;
  if (change.verdict === 'unchanged') {
    return {
      kind: 'change',
      arrow: '→',
      amount: 'No change',
      verdict: 'unchanged',
      label: `No change ${against}`,
    };
  }

  const up = change.delta > 0;
  let amount: string;
  // From a tiny or zero baseline a percentage says nothing ("3094%"): show the change itself.
  if (change.relative === null || Math.abs(change.relative) >= ABSOLUTE_FROM) {
    const { value, unit } = formatValue(Math.abs(change.delta), metric.unit);
    amount = unit ? `${value} ${unit}` : value;
  } else {
    const percent = Math.abs(change.relative) * 100;
    amount = percent < 1 ? '<1%' : `${Math.round(percent)}%`;
  }
  const judged =
    change.verdict === 'better' || change.verdict === 'worse' ? `, ${change.verdict}` : '';
  return {
    kind: 'change',
    arrow: up ? '↑' : '↓',
    amount,
    verdict: change.verdict,
    label: `${up ? 'Up' : 'Down'} ${amount} ${against}${judged}`,
  };
}

/** A note when the period reaches back before the collected history. */
export function partialNote(period: Period, coverageStart?: string): string | null {
  if (!coverageStart || period.start >= new Date(coverageStart)) return null;
  return `Partial: data starts ${shortDate.format(new Date(coverageStart))}`;
}
