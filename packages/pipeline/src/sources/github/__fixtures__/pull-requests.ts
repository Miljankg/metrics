import type { RawRecord } from '../../../raw-store.ts';
import type { GithubActor, PullRequestNode } from '../query.ts';
import { RAW_SCHEMA_VERSION } from '../query.ts';

// Hand-made PRs covering every pickup-time rule (spec edge cases). Shapes match real responses of
// PULL_REQUESTS_QUERY. Expected pickup values are noted per PR; the golden test depends on them.

const user = (login: string): GithubActor => ({ __typename: 'User', login, id: `U_${login}` });
const bot = (login: string): GithubActor => ({ __typename: 'Bot', login, id: `B_${login}` });

function pr(
  number: number,
  overrides: Partial<PullRequestNode> & {
    reviewsList?: [GithubActor | null, string | null, string?][];
    ready?: string[];
  },
): PullRequestNode {
  const { reviewsList = [], ready = [], ...rest } = overrides;
  return {
    id: `PR_${number}`,
    number,
    state: 'MERGED',
    isDraft: false,
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-20T10:00:00Z',
    mergedAt: '2026-11-20T10:00:00Z',
    closedAt: '2026-11-20T10:00:00Z',
    author: user('alice'),
    labels: { nodes: [] },
    reviews: {
      nodes: reviewsList.map(([author, submittedAt, state = 'COMMENTED'], i) => ({
        id: `PRR_${number}_${i}`,
        state,
        submittedAt,
        author,
      })),
    },
    timelineItems: { nodes: ready.map((createdAt) => ({ createdAt })) },
    ...rest,
  };
}

export const FIXTURE_REPO = 'acme/web';

export const FIXTURE_PRS: PullRequestNode[] = [
  // #1 → 3 h: bot review at 10:05 is ignored; first human review 13:00.
  pr(1, {
    labels: { nodes: [{ name: 'bug' }] },
    reviewsList: [
      [bot('renovate'), '2026-11-01T10:05:00Z'],
      [user('bob'), '2026-11-01T13:00:00Z', 'APPROVED'],
    ],
  }),
  // #2 → 1.5 h: draft opened 11-02, ready 11-03 09:00, reviewed 10:30.
  pr(2, {
    createdAt: '2026-11-02T08:00:00Z',
    ready: ['2026-11-03T09:00:00Z'],
    reviewsList: [[user('carol'), '2026-11-03T10:30:00Z', 'APPROVED']],
  }),
  // #3 → 6 h: ready, back to draft, ready again 11-05 12:00 (latest counts); reviewed 18:00.
  pr(3, {
    createdAt: '2026-11-04T00:00:00Z',
    ready: ['2026-11-04T01:00:00Z', '2026-11-05T12:00:00Z'],
    reviewsList: [[user('carol'), '2026-11-05T18:00:00Z', 'CHANGES_REQUESTED']],
  }),
  // #4 → no fact: only the author replied (self review).
  pr(4, {
    author: user('dave'),
    reviewsList: [[user('dave'), '2026-11-04T12:00:00Z']],
  }),
  // #5 → no fact: never reviewed (still open).
  pr(5, { state: 'OPEN', mergedAt: null, closedAt: null }),
  // #6 → 0 h: reviewed while still a draft (before the ready event); clamped to zero.
  pr(6, {
    createdAt: '2026-11-06T00:00:00Z',
    ready: ['2026-11-07T00:00:00Z'],
    reviewsList: [[user('erin'), '2026-11-06T12:00:00Z']],
  }),
  // #7 → 2 h: author account deleted (null author).
  pr(7, {
    createdAt: '2026-11-08T00:00:00Z',
    author: null,
    reviewsList: [[user('frank'), '2026-11-08T02:00:00Z']],
  }),
  // #8 → no fact: the only review is still pending (no submittedAt).
  pr(8, { reviewsList: [[user('bob'), null]] }),
];

/**
 * Expected pickup_time facts (hours) by PR number (LinearB: first non-author, non-bot review or
 * comment, else the merge). Median of [0, 1.5, 2, 3, 6, 456, 456] = 3.
 * - #4 -> 456: merged without review (the only reply is the author's own), so pickup runs from
 *   opened (11-01 10:00) to merged (11-20 10:00) = 19 days = 456 h.
 * - #8 -> 456: the only review is pending (no submittedAt), so same as #4.
 * - #5 stays out: open and never reviewed, so nothing ended the pickup.
 */
export const EXPECTED_PICKUP_HOURS: Record<number, number> = {
  1: 3,
  2: 1.5,
  3: 6,
  4: 456,
  6: 0,
  7: 2,
  8: 456,
};

export function fixtureRawRecords(
  fetchedAt = '2026-11-21T05:00:00.000Z',
): RawRecord<PullRequestNode>[] {
  return FIXTURE_PRS.map((node) => ({
    source: 'github',
    stream: 'pull_requests',
    id: `${FIXTURE_REPO}#${node.number}`,
    fetchedAt,
    schemaVersion: RAW_SCHEMA_VERSION,
    payload: node,
  }));
}
