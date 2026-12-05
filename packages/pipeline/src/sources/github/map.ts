import type { RawRecord } from '../../raw-store.ts';
import type { GithubActor, PullRequestNode } from './query.ts';

// GitHub raw payload → generic-model rows (001 data-model: pull_request, review; 006 data-model:
// pr_comment, new pull_request columns). Source-specific shapes stop here; metric definitions only
// ever see these rows. Fields missing from schema-version 1 records map to null.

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
  title: string | null;
  base_ref: string | null;
  /** Source branch and its repository's owner (a fork's), to match workflow runs (017). */
  head_ref: string | null;
  head_owner: string | null;
  /** Whether the PR targets the repository's default branch; null when unknown (old records). */
  base_is_default: boolean | null;
  /** Author date of the PR's first commit (LinearB: coding starts). */
  first_commit_at: string | null;
  commit_count: number | null;
  additions: number | null;
  deletions: number | null;
  changed_files: number | null;
}

export interface ReviewRow {
  key: string;
  pull_request_key: string;
  reviewer_id: string;
  reviewer_login: string;
  reviewer_is_bot: boolean;
  state: string;
  submitted_at: string;
  /** Inline comments submitted with this review. */
  comments_count: number;
  /** The review carries summary text (a general comment); false when unknown (old records). */
  has_body: boolean;
}

/** A comment on the PR conversation (not an inline review comment). First 50 per PR. */
export interface PrCommentRow {
  key: string;
  pull_request_key: string;
  author_id: string;
  author_login: string;
  author_is_bot: boolean;
  created_at: string;
}

const GHOST = { id: 'ghost', login: 'ghost', isBot: false };

export function actor(a: GithubActor | null): { id: string; login: string; isBot: boolean } {
  if (!a) return GHOST;
  return { id: a.id ?? `login:${a.login}`, login: a.login, isBot: a.__typename === 'Bot' };
}

export function mapPullRequest(record: RawRecord<PullRequestNode>): {
  pullRequest: PullRequestRow;
  reviews: ReviewRow[];
  comments: PrCommentRow[];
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
    title: node.title ?? null,
    base_ref: node.baseRefName ?? null,
    head_ref: node.headRefName ?? null,
    head_owner: node.headRepositoryOwner?.login ?? null,
    base_is_default:
      node.baseRefName && node.defaultBranch ? node.baseRefName === node.defaultBranch : null,
    first_commit_at: node.commits?.nodes[0]?.commit.authoredDate ?? null,
    commit_count: node.commits?.totalCount ?? null,
    additions: node.additions ?? null,
    deletions: node.deletions ?? null,
    changed_files: node.changedFiles ?? null,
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
        comments_count: r.comments?.totalCount ?? 0,
        has_body: (r.body ?? '').trim() !== '',
      };
    });

  const comments = (node.comments?.nodes ?? []).map((c): PrCommentRow => {
    const commenter = actor(c.author);
    return {
      key: `github:${c.id}`,
      pull_request_key: key,
      author_id: commenter.id,
      author_login: commenter.login,
      author_is_bot: commenter.isBot,
      created_at: c.createdAt,
    };
  });

  return { pullRequest, reviews, comments };
}
