import type { RawRecord, RawStore } from '../../raw-store.ts';
import type { GithubClient } from './client.ts';
import { type PullRequestNode, RAW_SCHEMA_VERSION } from './query.ts';

// Incremental collection (research R1, R2): page newest-updated first and stop at the cutoff.
// Raw pages are appended as they arrive; the watermark is written only after a repo completes,
// so a failed run re-fetches (harmlessly — latest version wins) instead of skipping data.

export const OVERLAP_MS = 60 * 60 * 1000;
const SOURCE = 'github';
const STREAM = 'pull_requests';

export interface Watermark {
  repo: string;
  /** Highest PR `updatedAt` stored for this repo. */
  watermark: string;
  lastRunAt: string;
  /** Start of the collected history: the first run's lower bound. Absent in state from before M4. */
  since?: string;
}

export interface CollectOptions {
  repos: readonly string[];
  /** Lower bound for repos that have no watermark yet. */
  since: Date;
  now?: () => Date;
  log?: (line: string) => void;
}

export interface RepoResult {
  repo: string;
  fetched: number;
  pages: number;
  watermark: string;
}

export const stateKey = (repo: string) => repo.replace('/', '__');

export async function collectGithub(
  client: Pick<GithubClient, 'pullRequestsPage'>,
  store: RawStore,
  options: CollectOptions,
): Promise<RepoResult[]> {
  const now = options.now ?? (() => new Date());

  // Repos are independent: collect them concurrently. Every repo finishes (and saves its own
  // watermark) even if another fails; the first failure is reported afterwards.
  const settled = await Promise.allSettled(
    options.repos.map((repo) => collectRepo(client, store, repo, options, now)),
  );
  const failure = settled.find((s) => s.status === 'rejected');
  if (failure) throw failure.reason;
  return settled.map((s) => (s as PromiseFulfilledResult<RepoResult>).value);
}

async function collectRepo(
  client: Pick<GithubClient, 'pullRequestsPage'>,
  store: RawStore,
  repo: string,
  options: CollectOptions,
  now: () => Date,
): Promise<RepoResult> {
  {
    const state = await store.readState<Watermark>(SOURCE, STREAM, stateKey(repo));
    const cutoff = state ? Date.parse(state.watermark) - OVERLAP_MS : options.since.getTime();
    let watermark = state?.watermark ?? new Date(cutoff).toISOString();
    let after: string | null = null;
    let fetched = 0;
    let pages = 0;
    let remaining = Number.NaN;

    for (;;) {
      const page = await client.pullRequestsPage(repo, after);
      pages += 1;
      remaining = page.rateLimit.remaining;
      const { nodes, pageInfo } = page.repository.pullRequests;
      const fresh = nodes.filter((n) => Date.parse(n.updatedAt) >= cutoff);
      const fetchedAt = now().toISOString();
      await store.append(fresh.map((node) => toRecord(repo, node, fetchedAt)));
      fetched += fresh.length;
      for (const node of fresh) if (node.updatedAt > watermark) watermark = node.updatedAt;
      if (fresh.length < nodes.length || !pageInfo.hasNextPage) break;
      after = pageInfo.endCursor;
    }

    await store.writeState(SOURCE, STREAM, stateKey(repo), {
      repo,
      watermark,
      lastRunAt: now().toISOString(),
      since: state ? state.since : new Date(cutoff).toISOString(),
    } satisfies Watermark);
    options.log?.(
      `${repo}: ${fetched} PRs in ${pages} page(s), watermark ${watermark}, ${remaining} GraphQL points left`,
    );
    return { repo, fetched, pages, watermark };
  }
}

function toRecord(
  repo: string,
  node: PullRequestNode,
  fetchedAt: string,
): RawRecord<PullRequestNode> {
  return {
    source: SOURCE,
    stream: STREAM,
    id: `${repo}#${node.number}`,
    fetchedAt,
    schemaVersion: RAW_SCHEMA_VERSION,
    payload: node,
  };
}
