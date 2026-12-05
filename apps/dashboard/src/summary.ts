import type { Fact, ManifestMetric, Period } from '@metrics/core';
import { periodDays } from '@metrics/core';
import { describeComparison, partialNote, valuesIn } from './comparison.ts';
import { describeTier } from './tier.ts';

// What a section says needs attention (019): how many of its tiles got worse or better than the
// previous period, and how many sit in the lowest level of their benchmark. Pure, so it is tested.

export interface SectionSummary {
  worse: number;
  better: number;
  /** Tiles in the last (worst) level of their tier scale. */
  lowest: number;
}

export interface SummaryTile {
  metric: ManifestMetric;
  /** The tile's facts after its filters. */
  facts: readonly Fact[];
  coverageStart?: string;
}

export function sectionSummary(tiles: readonly SummaryTile[], period: Period): SectionSummary {
  const summary: SectionSummary = { worse: 0, better: 0, lowest: 0 };
  for (const { metric, facts, coverageStart } of tiles) {
    const comparison = partialNote(period, coverageStart)
      ? null
      : describeComparison(metric, facts, period, coverageStart);
    if (comparison?.kind === 'change') {
      if (comparison.verdict === 'worse') summary.worse++;
      if (comparison.verdict === 'better') summary.better++;
    }
    const tier = describeTier(metric, valuesIn(facts, period), periodDays(period));
    if (tier && tier.index === tier.count - 1) summary.lowest++;
  }
  return summary;
}

/** The summary as short phrases, leaving out zero counts; empty when there is nothing to say. */
export function summaryPhrases(
  summary: SectionSummary,
): { tone: keyof SectionSummary; text: string }[] {
  const phrases: { tone: keyof SectionSummary; text: string }[] = [];
  if (summary.worse) phrases.push({ tone: 'worse', text: `${summary.worse} worse` });
  if (summary.better) phrases.push({ tone: 'better', text: `${summary.better} better` });
  if (summary.lowest) {
    phrases.push({ tone: 'lowest', text: `${summary.lowest} in the lowest benchmark level` });
  }
  return phrases;
}
