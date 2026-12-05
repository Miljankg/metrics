import type { RawRecord } from '../../../raw-store.ts';
import type { GithubActor, PullRequestNode, ReleaseNode } from '../query.ts';
import { RAW_SCHEMA_VERSION } from '../query.ts';

// Schema-version-2 fixture for the PR-metrics golden tests: one repository, nine pull requests and
// eight releases with round timestamps (all UTC, November 2026), so every expected value in
// `process/pr-metrics.golden.test.ts` can be calculated by hand.

export const PR_METRICS_REPO = 'acme/web';
const DEFAULT_BRANCH = 'main';

export const user = (login: string): GithubActor => ({
  __typename: 'User',
  login,
  id: `U_${login}`,
});
const bot = (login: string): GithubActor => ({ __typename: 'Bot', login, id: `B_${login}` });
const at = (day: string, time: string) => `2026-11-${day}T${time}:00Z`;

export interface PrSpec {
  number: number;
  title: string;
  author: GithubActor;
  firstCommit: string;
  createdAt: string;
  mergedAt: string | null;
  additions: number;
  deletions: number;
  base?: string;
  isDraft?: boolean;
  ready?: string[];
  /** [reviewer, submittedAt, inline comment count, summary text (default none)] */
  reviews?: [GithubActor, string, number, string?][];
  /** [author, createdAt] conversation comments */
  comments?: [GithubActor, string][];
}

export function pr(spec: PrSpec): PullRequestNode {
  const reviews = spec.reviews ?? [];
  const comments = spec.comments ?? [];
  const merged = spec.mergedAt !== null;
  return {
    id: `PR_${spec.number}`,
    number: spec.number,
    title: spec.title,
    state: merged ? 'MERGED' : 'OPEN',
    isDraft: spec.isDraft ?? false,
    createdAt: spec.createdAt,
    updatedAt: spec.mergedAt ?? spec.createdAt,
    mergedAt: spec.mergedAt,
    closedAt: spec.mergedAt,
    baseRefName: spec.base ?? DEFAULT_BRANCH,
    defaultBranch: DEFAULT_BRANCH,
    additions: spec.additions,
    deletions: spec.deletions,
    changedFiles: 3,
    author: spec.author,
    labels: { nodes: [] },
    commits: {
      totalCount: 1,
      nodes: [{ commit: { authoredDate: spec.firstCommit, committedDate: spec.firstCommit } }],
    },
    comments: {
      totalCount: comments.length,
      nodes: comments.map(([author, createdAt], i) => ({
        id: `IC_${spec.number}_${i}`,
        createdAt,
        author,
      })),
    },
    reviews: {
      nodes: reviews.map(([author, submittedAt, count, body], i) => ({
        id: `PRR_${spec.number}_${i}`,
        state: 'COMMENTED',
        submittedAt,
        ...(body === undefined ? {} : { body }),
        comments: { totalCount: count },
        author,
      })),
    },
    timelineItems: { nodes: (spec.ready ?? []).map((createdAt) => ({ createdAt })) },
  };
}

const alice = user('alice');
const bob = user('bob');
const carol = user('carol');
const dave = user('dave');

export const PR_METRICS_PRS: PullRequestNode[] = [
  // #1 normal: review by bob with 3 inline comments and a summary text; conversation comments by
  // the author and a bot are ignored, carol's counts.
  pr({
    number: 1,
    title: 'Add search box',
    author: alice,
    firstCommit: at('02', '09:00'),
    createdAt: at('02', '10:00'),
    mergedAt: at('02', '15:00'),
    additions: 50,
    deletions: 10,
    reviews: [[bob, at('02', '12:00'), 3, 'Looks good overall, one nit']],
    comments: [
      [alice, at('02', '11:00')],
      [bot('renovate'), at('02', '11:30')],
      [carol, at('02', '13:00')],
    ],
  }),
  // #2 opened as draft, marked ready the next morning, then reviewed without inline comments.
  pr({
    number: 2,
    title: 'Refactor router',
    author: bob,
    firstCommit: at('02', '14:00'),
    createdAt: at('02', '16:00'),
    ready: [at('03', '09:00')],
    mergedAt: at('03', '12:00'),
    additions: 200,
    deletions: 100,
    reviews: [[carol, at('03', '11:00'), 0]],
  }),
  // #3 merged without review (only the author commented on it).
  pr({
    number: 3,
    title: 'Fix typo',
    author: carol,
    firstCommit: at('03', '08:00'),
    createdAt: at('03', '10:00'),
    mergedAt: at('03', '14:00'),
    additions: 5,
    deletions: 5,
    comments: [[carol, at('03', '11:00')]],
  }),
  // #4 bot-authored: excluded from every per-PR metric, but still shipped by a deployment.
  pr({
    number: 4,
    title: 'Bump left-pad',
    author: bot('renovate'),
    firstCommit: at('04', '08:00'),
    createdAt: at('04', '08:30'),
    mergedAt: at('04', '10:00'),
    additions: 2,
    deletions: 2,
    reviews: [[bob, at('04', '09:00'), 0]],
  }),
  // #5 merged into `next`, not the default branch: never deployed.
  pr({
    number: 5,
    title: 'Prototype next API',
    author: dave,
    base: 'next',
    firstCommit: at('04', '08:00'),
    createdAt: at('04', '09:00'),
    mergedAt: at('04', '11:00'),
    additions: 30,
    deletions: 10,
    reviews: [[bob, at('04', '09:30'), 1]],
  }),
  // #6 the change that later gets reverted: inline comments 2 (the review's summary is only
  // whitespace, so it does not count) plus one conversation comment.
  pr({
    number: 6,
    title: 'Add checkout flow',
    author: alice,
    firstCommit: at('05', '08:00'),
    createdAt: at('05', '09:00'),
    mergedAt: at('05', '12:00'),
    additions: 120,
    deletions: 30,
    reviews: [[carol, at('05', '10:00'), 2, '   ']],
    comments: [[bob, at('05', '11:00')]],
  }),
  // #7 GitHub's revert of #6, merged without review.
  pr({
    number: 7,
    title: 'Revert "Add checkout flow"',
    author: bob,
    firstCommit: at('07', '09:00'),
    createdAt: at('07', '09:30'),
    mergedAt: at('07', '10:00'),
    additions: 20,
    deletions: 120,
  }),
  // #8 still open, no review yet.
  pr({
    number: 8,
    title: 'Add dark mode',
    author: carol,
    firstCommit: at('08', '08:00'),
    createdAt: at('08', '09:00'),
    mergedAt: null,
    additions: 80,
    deletions: 0,
  }),
  // #9 a draft that is still a draft.
  pr({
    number: 9,
    title: 'WIP export',
    author: dave,
    isDraft: true,
    firstCommit: at('09', '08:00'),
    createdAt: at('09', '10:00'),
    mergedAt: null,
    additions: 10,
    deletions: 0,
  }),
];

export function release(
  tag: string,
  publishedAt: string,
  flags: Partial<ReleaseNode> = {},
): ReleaseNode {
  return {
    id: `REL_${tag}`,
    tagName: tag,
    name: tag,
    isPrerelease: false,
    isDraft: false,
    createdAt: publishedAt,
    publishedAt,
    author: alice,
    ...flags,
  };
}

export const PR_METRICS_RELEASES: ReleaseNode[] = [
  release('v1.1.0', at('02', '18:00')), // deployment 1
  release('v1.2.0', at('03', '18:00')), // deployment 2 ...
  release('v1.2.1', at('03', '18:10')), // ... same deployment: within 15 minutes
  release('v1.3.0-rc.1', at('04', '12:00'), { isPrerelease: true }), // ignored: prerelease
  release('v1.3.0', at('05', '09:00')), // deployment 3
  release('v1.4.0', at('06', '12:00')), // deployment 4
  release('v1.2.2', at('07', '15:00')), // ignored: backport (lower than v1.4.0, published later)
  release('v1.5.0', at('08', '12:00')), // deployment 5
];

export function prMetricsRawRecords(
  fetchedAt = '2026-11-10T05:00:00.000Z',
): (RawRecord<PullRequestNode> | RawRecord<ReleaseNode>)[] {
  const base = { source: 'github', fetchedAt, schemaVersion: RAW_SCHEMA_VERSION };
  return [
    ...PR_METRICS_PRS.map(
      (payload): RawRecord<PullRequestNode> => ({
        ...base,
        stream: 'pull_requests',
        id: `${PR_METRICS_REPO}#${payload.number}`,
        payload,
      }),
    ),
    ...PR_METRICS_RELEASES.map(
      (payload): RawRecord<ReleaseNode> => ({
        ...base,
        stream: 'releases',
        id: `${PR_METRICS_REPO}@${payload.tagName}`,
        payload,
      }),
    ),
  ];
}
