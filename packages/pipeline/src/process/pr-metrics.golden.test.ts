import { aggregate, type Manifest } from '@metrics/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { PR_METRICS_REPO, prMetricsRawRecords } from '../sources/github/__fixtures__/pr-metrics.ts';
import { processWorkspace } from './__fixtures__/workspace.ts';

// Every expected value below is calculated by hand from the catalog YAML and the model rules over
// the fixture in `sources/github/__fixtures__/pr-metrics.ts` (times are 2026-11-DD HH:MM UTC):
//
//  PR  author  first commit  opened       ready        first review act.      merged       +/-      deployed
//  #1  alice   02 09:00      02 10:00     -            02 12:00 bob review    02 15:00     50/10    D1 02 18:00
//  #2  bob     02 14:00      02 16:00     03 09:00     03 11:00 carol review  03 12:00     200/100  D2 03 18:00
//  #3  carol   03 08:00      03 10:00     -            none (self comment)    03 14:00     5/5      D2 03 18:00
//  #4  bot     (excluded from per-PR metrics)                                   04 10:00              D3 05 09:00
//  #5  dave    04 08:00      04 09:00     -            04 09:30 bob review    04 11:00     30/10    never (base `next`)
//  #6  alice   05 08:00      05 09:00     -            05 10:00 carol review  05 12:00     120/30   D4 06 12:00
//  #7  bob     07 09:00      07 09:30     -            none (revert of #6)    07 10:00     20/120   D5 08 12:00
//  #8  carol   08 08:00      08 09:00     -            none, still open       -            80/0     -
//  #9  dave    draft, still open                                                -                     -
//
// Deployments: D1 v1.1.0 02 18:00; D2 v1.2.0 03 18:00 (+ v1.2.1 at 18:10, same deployment);
// D3 v1.3.0 05 09:00 (the v1.3.0-rc.1 prerelease is ignored); D4 v1.4.0 06 12:00;
// D5 v1.5.0 08 12:00 (the v1.2.2 backport published 07 15:00 is ignored).

const pr = (n: number) => `github:${PR_METRICS_REPO}#${n}`;
const dep = (day: string, time: string) =>
  `github:${PR_METRICS_REPO}:deploy:2026-11-${day}T${time}:00Z`;
const iso = (day: string, time: string) => `2026-11-${day}T${time}:00.000Z`;

type Row = [key: string, ts: string, value: number];

/** The reporting period used for the rate metrics: 30 days. */
const SPAN_DAYS = 30;

let facts: (id: string) => Promise<{ item_key: string; ts: string; value: number }[]>;
let manifest: Manifest;

beforeAll(async () => {
  const ws = await processWorkspace(
    [PR_METRICS_REPO],
    [
      'coding_time',
      'pickup_time',
      'review_time',
      'deploy_time',
      'cycle_time',
      'pr_size',
      'merge_frequency',
      'prs_merged_without_review',
      'review_depth',
      'deployment_frequency',
      'change_fail_rate',
      'failed_deployment_recovery_time',
      'deployment_rework_rate',
    ],
  );
  await ws.raw.append(prMetricsRawRecords());
  manifest = await ws.run();
  facts = ws.facts;
});

/**
 * Checks one metric: the exact rows (sorted by ts, then key) and the aggregate, using the
 * aggregate kind the metric's definition declares (read from the manifest) over a 30-day span.
 */
async function expectMetric(id: string, rows: Row[], expectedAggregate: number) {
  const kind = manifest.metrics.find((m) => m.id === id)?.aggregate;
  if (!kind) throw new Error(`no manifest entry for ${id}`);
  const actual = await facts(id);
  expect(actual.map((f): Row => [f.item_key, f.ts, f.value])).toEqual(rows);
  expect(
    aggregate(
      kind,
      actual.map((f) => f.value),
      SPAN_DAYS,
    ),
  ).toBeCloseTo(expectedAggregate, 10);
}

describe('PR metrics golden tests', () => {
  it('coding_time: first commit to opened/ready; bots and drafts out', () =>
    expectMetric(
      'coding_time',
      [
        // #1: 10:00 - 09:00 = 1 h, ts = opened
        [pr(1), iso('02', '10:00'), 1],
        // #2: ready 03 09:00 - first commit 02 14:00 = 19 h, ts = ready (draft rule)
        [pr(2), iso('03', '09:00'), 19],
        // #3: 10:00 - 08:00 = 2 h
        [pr(3), iso('03', '10:00'), 2],
        // #5: 09:00 - 08:00 = 1 h (non-default base still counts)
        [pr(5), iso('04', '09:00'), 1],
        // #6: 09:00 - 08:00 = 1 h
        [pr(6), iso('05', '09:00'), 1],
        // #7: 09:30 - 09:00 = 0.5 h
        [pr(7), iso('07', '09:30'), 0.5],
        // #8: open but not draft: 09:00 - 08:00 = 1 h. #4 is a bot, #9 a draft: no facts.
        [pr(8), iso('08', '09:00'), 1],
      ],
      // sorted [0.5, 1, 1, 1, 1, 2, 19]: 4th of 7 = 1
      1,
    ));

  it('pickup_time: opened/ready to first non-author, non-bot activity; reviewed PRs only', () =>
    expectMetric(
      'pickup_time',
      [
        // #1: first activity = min(bob review 12:00, carol comment 13:00) = 12:00; 12:00 - 10:00 = 2 h
        [pr(1), iso('02', '12:00'), 2],
        // #2: review 03 11:00 - ready 03 09:00 = 2 h (not from opened 02 16:00)
        [pr(2), iso('03', '11:00'), 2],
        // #5: 09:30 - 09:00 = 0.5 h
        [pr(5), iso('04', '09:30'), 0.5],
        // #6: min(carol review 10:00, bob comment 11:00) = 10:00; 10:00 - 09:00 = 1 h
        [pr(6), iso('05', '10:00'), 1],
        // #3 (own comment only) and #7 (no activity) were merged without review: no facts.
        // #8 open without activity, #9 draft, #4 bot: no facts.
      ],
      // sorted [0.5, 1, 2, 2]: (1 + 2) / 2 = 1.5
      1.5,
    ));

  it('review_time: first review activity to merge, merged reviewed PRs only', () =>
    expectMetric(
      'review_time',
      [
        // #1: merged 15:00 - 12:00 = 3 h
        [pr(1), iso('02', '15:00'), 3],
        // #2: 12:00 - 11:00 = 1 h
        [pr(2), iso('03', '12:00'), 1],
        // #5: 11:00 - 09:30 = 1.5 h
        [pr(5), iso('04', '11:00'), 1.5],
        // #6: 12:00 - 10:00 = 2 h
        [pr(6), iso('05', '12:00'), 2],
        // #3 and #7 had no review activity: no facts (no more zeros).
      ],
      // sorted [1, 1.5, 2, 3]: (1.5 + 2) / 2 = 1.75
      1.75,
    ));

  it('deploy_time: merge to the first production deployment after it', () =>
    expectMetric(
      'deploy_time',
      [
        // #1: D1 02 18:00 - merged 15:00 = 3 h
        [pr(1), iso('02', '18:00'), 3],
        // #2: D2 03 18:00 - merged 12:00 = 6 h (same ts as #3, sorted by key)
        [pr(2), iso('03', '18:00'), 6],
        // #3: D2 03 18:00 - merged 14:00 = 4 h
        [pr(3), iso('03', '18:00'), 4],
        // #6: D4 06 12:00 - merged 05 12:00 = 24 h (D3 05 09:00 is before the merge)
        [pr(6), iso('06', '12:00'), 24],
        // #7: D5 08 12:00 - merged 07 10:00 = 26 h (the 07 15:00 backport is ignored)
        [pr(7), iso('08', '12:00'), 26],
        // #4 is a bot, #5 targets `next`, #8/#9 are unmerged: no facts.
      ],
      // sorted [3, 4, 6, 24, 26]: 3rd of 5 = 6
      6,
    ));

  it('cycle_time: first commit to deployment', () =>
    expectMetric(
      'cycle_time',
      [
        // #1: 02 09:00 -> 02 18:00 = 9 h (= coding 1 + pickup 2 + review 3 + deploy 3)
        [pr(1), iso('02', '18:00'), 9],
        // #2: 02 14:00 -> 03 18:00 = 28 h (= 19 + 2 + 1 + 6)
        [pr(2), iso('03', '18:00'), 28],
        // #3: 03 08:00 -> 03 18:00 = 10 h (= 2 + 4 + 4: coding, opened to merge, deploy)
        [pr(3), iso('03', '18:00'), 10],
        // #6: 05 08:00 -> 06 12:00 = 28 h (= 1 + 1 + 2 + 24)
        [pr(6), iso('06', '12:00'), 28],
        // #7: 07 09:00 -> 08 12:00 = 27 h (= 0.5 + 0.5 + 26: coding, opened to merge, deploy)
        [pr(7), iso('08', '12:00'), 27],
      ],
      // sorted [9, 10, 27, 28, 28]: 3rd of 5 = 27
      27,
    ));

  it('pr_size: additions plus deletions of merged PRs', () =>
    expectMetric(
      'pr_size',
      [
        // #1: 50 + 10
        [pr(1), iso('02', '15:00'), 60],
        // #2: 200 + 100
        [pr(2), iso('03', '12:00'), 300],
        // #3: 5 + 5
        [pr(3), iso('03', '14:00'), 10],
        // #5: 30 + 10
        [pr(5), iso('04', '11:00'), 40],
        // #6: 120 + 30
        [pr(6), iso('05', '12:00'), 150],
        // #7: 20 + 120
        [pr(7), iso('07', '10:00'), 140],
      ],
      // sorted [10, 40, 60, 140, 150, 300]: (60 + 140) / 2 = 100
      100,
    ));

  it('merge_frequency: one fact per merged, non-bot PR, as merges per day', () =>
    expectMetric(
      'merge_frequency',
      [
        [pr(1), iso('02', '15:00'), 1],
        [pr(2), iso('03', '12:00'), 1],
        [pr(3), iso('03', '14:00'), 1],
        [pr(5), iso('04', '11:00'), 1],
        [pr(6), iso('05', '12:00'), 1],
        [pr(7), iso('07', '10:00'), 1],
      ],
      // #1, #2, #3, #5, #6, #7 merged (#4 bot, #8 open, #9 draft): 6 merges / 30 days = 0.2 per day
      0.2,
    ));

  it('prs_merged_without_review: share of merged PRs with no outside review activity', () =>
    expectMetric(
      'prs_merged_without_review',
      [
        // one row per merged non-bot PR: 1 = no review activity, 0 = reviewed
        [pr(1), iso('02', '15:00'), 0],
        [pr(2), iso('03', '12:00'), 0],
        // #3: only its author commented
        [pr(3), iso('03', '14:00'), 1],
        [pr(5), iso('04', '11:00'), 0],
        [pr(6), iso('05', '12:00'), 0],
        // #7: nobody looked at the revert
        [pr(7), iso('07', '10:00'), 1],
      ],
      // mean (0 + 0 + 1 + 0 + 0 + 1) / 6 = 1/3
      1 / 3,
    ));

  it('review_depth: inline comments, review summaries and conversation comments by others', () =>
    expectMetric(
      'review_depth',
      [
        // #1: bob review 3 inline + 1 summary text + carol 1 conversation (author and bot comments
        // left out) = 5
        [pr(1), iso('02', '15:00'), 5],
        // #2: carol review with 0 inline comments and no summary, no conversation = 0
        [pr(2), iso('03', '12:00'), 0],
        // #5: bob review 1 inline = 1
        [pr(5), iso('04', '11:00'), 1],
        // #6: carol review 2 inline + whitespace-only summary (0) + bob 1 conversation = 3
        [pr(6), iso('05', '12:00'), 3],
        // #3 and #7 had no review activity: no facts.
      ],
      // (5 + 0 + 1 + 3) / 4 = 2.25
      2.25,
    ));

  it('deployment_frequency: one fact per production deployment, per week', () =>
    expectMetric(
      'deployment_frequency',
      [
        // D1 v1.1.0
        [dep('02', '18:00'), iso('02', '18:00'), 1],
        // D2 v1.2.0 + v1.2.1 (10 minutes apart: one deployment)
        [dep('03', '18:00'), iso('03', '18:00'), 1],
        // D3 v1.3.0 (the rc prerelease at 04 12:00 is ignored)
        [dep('05', '09:00'), iso('05', '09:00'), 1],
        // D4 v1.4.0
        [dep('06', '12:00'), iso('06', '12:00'), 1],
        // D5 v1.5.0 (the v1.2.2 backport is ignored)
        [dep('08', '12:00'), iso('08', '12:00'), 1],
      ],
      // 8 releases - 1 prerelease - 1 backport - 1 merged into D2 = 5 deployments;
      // 5 / 30 days * 7 = 35 / 30 = 7/6 per week
      7 / 6,
    ));

  it('change_fail_rate: deployments shipping a PR reverted within 7 days', () =>
    expectMetric(
      'change_fail_rate',
      [
        // D1 ships #1: not reverted
        [dep('02', '18:00'), iso('02', '18:00'), 0],
        // D2 ships #2 and #3: not reverted
        [dep('03', '18:00'), iso('03', '18:00'), 0],
        // D3 ships only the bot PR #4: not reverted
        [dep('05', '09:00'), iso('05', '09:00'), 0],
        // D4 ships #6; #7 reverts it, merged 07 10:00 <= 06 12:00 + 7 d: failed
        [dep('06', '12:00'), iso('06', '12:00'), 1],
        // D5 ships #7 (the revert itself): not reverted
        [dep('08', '12:00'), iso('08', '12:00'), 0],
      ],
      // 1 failed of 5 = 0.2
      0.2,
    ));

  it('failed_deployment_recovery_time: failed deployment to the deployment shipping the revert', () =>
    expectMetric(
      'failed_deployment_recovery_time',
      [
        // D4 (06 12:00) failed; #7 revert deployed in D5 08 12:00: 48 h, ts = recovery deployment
        [dep('06', '12:00'), iso('08', '12:00'), 48],
        // No other deployment failed.
      ],
      // single value
      48,
    ));

  it('deployment_rework_rate: deployments that ship a revert', () =>
    expectMetric(
      'deployment_rework_rate',
      [
        [dep('02', '18:00'), iso('02', '18:00'), 0],
        [dep('03', '18:00'), iso('03', '18:00'), 0],
        [dep('05', '09:00'), iso('05', '09:00'), 0],
        [dep('06', '12:00'), iso('06', '12:00'), 0],
        // D5 ships #7, the revert of #6
        [dep('08', '12:00'), iso('08', '12:00'), 1],
      ],
      // 1 of 5 = 0.2
      0.2,
    ));
});
