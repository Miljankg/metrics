import type { RawRecord } from '../../raw-store.ts';
import type { GithubActor, PullRequestNode } from './query.ts';

// GitHub raw payload → generic-model rows (data-model.md: pull_request, review). Source-specific
// shapes stop here; metric definitions only ever see these rows.

export interface PullRequestRow {
  key: string;
  source: 'github';
  source_id: string;
  repo: string;
  number: number;
  state: 'open' | 'merged' | 'closed';
  is_draft: boolean;
  author_id: string;
  author_login: string;
  author_is_bot: boolean;
  labels: string[];
  created_at: string;
  ready_for_review_at: string | null;
  merged_at: string | null;
  closed_at: string | null;
  updated_at: string;
}

export interface ReviewRow {
  key: string;
  pull_request_key: string;
  reviewer_id: string;
  reviewer_login: string;
  reviewer_is_bot: boolean;
  state: string;
  submitted_at: string;
}

const GHOST = { id: 'ghost', login: 'ghost', isBot: false };

function actor(a: GithubActor | null): { id: string; login: string; isBot: boolean } {
  if (!a) return GHOST;
  return { id: a.id ?? `login:${a.login}`, login: a.login, isBot: a.__typename === 'Bot' };
}

export function mapPullRequest(record: RawRecord<PullRequestNode>): {
  pullRequest: PullRequestRow;
  reviews: ReviewRow[];
} {
  const node = record.payload;
  const repo = record.id.slice(0, record.id.lastIndexOf('#'));
  const key = `github:${record.id}`;
  const author = actor(node.author);
  const readyEvents = node.timelineItems.nodes
    .map((n) => n?.createdAt)
    .filter((t): t is string => typeof t === 'string')
    .sort();

  const pullRequest: PullRequestRow = {
    key,
    source: 'github',
    source_id: record.id,
    repo,
    number: node.number,
    state: node.state === 'MERGED' ? 'merged' : node.state === 'CLOSED' ? 'closed' : 'open',
    is_draft: node.isDraft,
    author_id: author.id,
    author_login: author.login,
    author_is_bot: author.isBot,
    labels: node.labels.nodes.map((l) => l.name),
    created_at: node.createdAt,
    ready_for_review_at: readyEvents.at(-1) ?? null,
    merged_at: node.mergedAt,
    closed_at: node.closedAt,
    updated_at: node.updatedAt,
  };

  const reviews = node.reviews.nodes
    .filter((r) => r.submittedAt !== null)
    .map((r): ReviewRow => {
      const reviewer = actor(r.author);
      return {
        key: `github:${r.id}`,
        pull_request_key: key,
        reviewer_id: reviewer.id,
        reviewer_login: reviewer.login,
        reviewer_is_bot: reviewer.isBot,
        state: r.state,
        submitted_at: r.submittedAt as string,
      };
    });

  return { pullRequest, reviews };
}
