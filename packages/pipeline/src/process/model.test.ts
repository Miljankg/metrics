import { describe, expect, it } from 'vitest';
import type { PrCommentRow, PullRequestRow, ReviewRow } from '../sources/github/map.ts';
import type { DeploymentRow } from '../sources/github/releases.ts';
import { createModel } from './model.ts';

// The derived pull_request columns every 006 definition relies on (data-model.md).

const pr = (
  number: number,
  title: string,
  mergedAt: string | null,
  extra: Partial<PullRequestRow> = {},
): PullRequestRow => ({
  key: `github:acme/web#${number}`,
  source: 'github',
  source_id: `acme/web#${number}`,
  repo: 'acme/web',
  number,
  state: mergedAt ? 'merged' : 'open',
  is_draft: false,
  author_id: 'U_alice',
  author_login: 'alice',
  author_is_bot: false,
  labels: [],
  created_at: '2026-11-01T00:00:00Z',
  ready_for_review_at: null,
  merged_at: mergedAt,
  closed_at: mergedAt,
  updated_at: mergedAt ?? '2026-11-01T00:00:00Z',
  title,
  base_ref: 'main',
  base_is_default: true,
  first_commit_at: '2026-10-31T00:00:00Z',
  commit_count: 1,
  additions: 1,
  deletions: 1,
  changed_files: 1,
  ...extra,
});

const deployment = (at: string): DeploymentRow => ({
  key: `d:${at}`,
  source: 'github',
  repo: 'acme/web',
  environment: 'production',
  deployed_at: at,
  tags: [],
  actor_id: 'U_rel',
});

const comment = (n: number, author: string, at: string, isBot = false): PrCommentRow => ({
  key: `c:${n}:${at}`,
  pull_request_key: `github:acme/web#${n}`,
  author_id: author,
  author_login: author,
  author_is_bot: isBot,
  created_at: at,
});

const review = (n: number, reviewer: string, at: string): ReviewRow => ({
  key: `r:${n}:${at}`,
  pull_request_key: `github:acme/web#${n}`,
  reviewer_id: reviewer,
  reviewer_login: reviewer,
  reviewer_is_bot: false,
  state: 'APPROVED',
  submitted_at: at,
  comments_count: 0,
  has_body: false,
});

async function derived() {
  const connection = await createModel({
    pull_request: [
      pr(1, 'Add X', '2026-11-02T00:00:00Z'),
      pr(2, 'Revert "Add X"', '2026-11-04T00:00:00Z'),
      pr(3, 'Fix Y', '2026-11-06T00:00:00Z'),
      pr(4, 'Revert the Y fix from #3', '2026-11-06T01:00:00Z'),
      pr(5, 'revert: config tweak', '2026-11-08T00:00:00Z'),
      pr(6, 'Next only', '2026-11-08T00:00:00Z', { base_ref: 'next', base_is_default: false }),
      pr(7, 'Open', null),
    ],
    review: [review(1, 'U_bob', '2026-11-01T05:00:00Z')],
    pr_comment: [
      comment(1, 'U_alice', '2026-11-01T01:00:00Z'), // author: ignored
      comment(1, 'B_bot', '2026-11-01T02:00:00Z', true), // bot: ignored
      comment(1, 'U_carol', '2026-11-01T03:00:00Z'), // first real activity
    ],
    deployment: [
      deployment('2026-11-03T00:00:00Z'),
      deployment('2026-11-07T00:00:00Z'),
      deployment('2026-11-09T00:00:00Z'),
    ],
  });
  const rows = (
    await connection.runAndReadAll(
      `select number, first_review_activity_at::VARCHAR as activity, deployed_at::VARCHAR as deployed,
              is_revert, reverts_pull_request_key as reverts
       from pull_request order by number`,
    )
  ).getRowObjectsJson();
  connection.closeSync();
  return new Map(rows.map((r) => [Number(r.number), r]));
}

describe('derived pull_request columns', () => {
  it('starts review at the first comment or review by a non-author human', async () => {
    const rows = await derived();
    expect(rows.get(1)?.activity).toBe('2026-11-01 03:00:00+00');
    expect(rows.get(3)?.activity).toBeNull();
  });

  it('ships a merged default-branch PR with the first deployment at or after its merge', async () => {
    const rows = await derived();
    expect(rows.get(1)?.deployed).toBe('2026-11-03 00:00:00+00');
    expect(rows.get(3)?.deployed).toBe('2026-11-07 00:00:00+00');
    expect(rows.get(6)?.deployed).toBeNull(); // not the default branch
    expect(rows.get(7)?.deployed).toBeNull(); // not merged
  });

  it('links reverts by quoted title or by #number, and flags unlinked ones', async () => {
    const rows = await derived();
    expect(rows.get(2)).toMatchObject({ is_revert: true, reverts: 'github:acme/web#1' });
    expect(rows.get(4)).toMatchObject({ is_revert: true, reverts: 'github:acme/web#3' });
    expect(rows.get(5)).toMatchObject({ is_revert: true, reverts: null });
    expect(rows.get(3)).toMatchObject({ is_revert: false, reverts: null });
  });
});
