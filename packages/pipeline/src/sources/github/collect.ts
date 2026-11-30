import type { RawRecord, RawStore } from '../../raw-store.ts';
import type { GithubClient } from './client.ts';
import {
  type Connection,
  type PullRequestNode,
  RAW_SCHEMA_VERSION,
  type RateLimit,
  type ReleaseNode,
} from './query.ts';

// Incremental collection (001 research R1, R2): page newest first and stop at the cutoff.
// Raw pages are appended as they arrive; the watermark is written only after a repo's stream
// completes, so a failed run re-fetches (harmlessly — latest version wins) instead of skipping data.
// When RAW_SCHEMA_VERSION changes, each stream re-collects its history once from its recorded start,
// so every record carries the new fields (006 research R5).

export const OVERLAP_MS = 60 * 60 * 1000;
const SOURCE = 'github';

export interface Watermark {
  repo: string;
  /** Highest ordering timestamp stored for this repo and stream. */
  watermark: string;
  lastRunAt: string;
  /** Start of the collected history: the first run's lower bound. Absent in state from before M4. */
  since?: string;
  /** Raw schema version the stream was last collected with. Absent before 006. */
  schemaVersion?: number;
}

export interface CollectOptions {
  repos: readonly string[];
  /** Lower bound for pull requests of repos that have no watermark yet. */
  since: Date;
  now?: () => Date;
  log?: (line: string) => void;
}

export interface RepoResult {
  repo: string;
  stream: string;
  fetched: number;
  pages: number;
  watermark: string;
}

type Client = Pick<GithubClient, 'pullRequestsPage' | 'releasesPage'>;

interface Page<N> {
  rateLimit: RateLimit;
  connection: Connection<N>;
}

/** How one GitHub stream is paged, ordered and identified. */
interface StreamSpec<N> {
  stream: 'pull_requests' | 'releases';
  fetch(client: Client, repo: string, after: string | null): Promise<Page<N>>;
  /** Timestamp the stream is ordered by, newest first. */
  orderedAt(node: N): string;
  recordId(repo: string, node: N): string;
  /** Lower bound of a first collection; `null` collects the whole history. */
  firstRunSince(options: CollectOptions): Date | null;
}

const PULL_REQUESTS: StreamSpec<PullRequestNode> = {
  stream: 'pull_requests',
  async fetch(client, repo, after) {
    const page = await client.pullRequestsPage(repo, after);
    const defaultBranch = page.repository.defaultBranchRef?.name;
    const { pageInfo, nodes } = page.repository.pullRequests;
    return {
      rateLimit: page.rateLimit,
      connection: {
        pageInfo,
        nodes: nodes.map((n) => (defaultBranch ? { ...n, defaultBranch } : n)),
      },
    };
  },
  orderedAt: (node) => node.updatedAt,
  recordId: (repo, node) => `${repo}#${node.number}`,
  firstRunSince: (options) => options.since,
};

const RELEASES: StreamSpec<ReleaseNode> = {
  stream: 'releases',
  async fetch(client, repo, after) {
    const page = await client.releasesPage(repo, after);
    return { rateLimit: page.rateLimit, connection: page.repository.releases };
  },
  orderedAt: (node) => node.createdAt,
  recordId: (repo, node) => `${repo}@${node.tagName}`,
  // All releases: telling main-line releases from backports needs the earlier versions (R3).
  firstRunSince: () => null,
};

export const stateKey = (repo: string) => repo.replace('/', '__');

export async function collectGithub(
  client: Client,
  store: RawStore,
  options: CollectOptions,
): Promise<RepoResult[]> {
  const now = options.now ?? (() => new Date());
  const jobs = options.repos.flatMap((repo) => [
    collectStream(client, store, repo, PULL_REQUESTS, options, now),
    collectStream(client, store, repo, RELEASES, options, now),
  ]);
  // Repos and streams are independent: every one finishes (and saves its own watermark) even if
  // another fails; the first failure is reported afterwards.
  const settled = await Promise.allSettled(jobs);
  const failure = settled.find((s) => s.status === 'rejected');
  if (failure) throw failure.reason;
  return settled.map((s) => (s as PromiseFulfilledResult<RepoResult>).value);
}

async function collectStream<N>(
  client: Client,
  store: RawStore,
  repo: string,
  spec: StreamSpec<N>,
  options: CollectOptions,
  now: () => Date,
): Promise<RepoResult> {
  const state = await store.readState<Watermark>(SOURCE, spec.stream, stateKey(repo));
  const current = state?.schemaVersion === RAW_SCHEMA_VERSION ? state : null;
  const firstSince = state?.since ? new Date(state.since) : spec.firstRunSince(options);
  const cutoff = current
    ? Date.parse(current.watermark) - OVERLAP_MS
    : (firstSince?.getTime() ?? Number.NEGATIVE_INFINITY);

  let watermark = current?.watermark ?? '';
  let after: string | null = null;
  let fetched = 0;
  let pages = 0;
  let remaining = Number.NaN;

  for (;;) {
    const page = await spec.fetch(client, repo, after);
    pages += 1;
    remaining = page.rateLimit.remaining;
    const { nodes, pageInfo } = page.connection;
    const fresh = nodes.filter((n) => Date.parse(spec.orderedAt(n)) >= cutoff);
    const fetchedAt = now().toISOString();
    await store.append(fresh.map((node) => toRecord(spec, repo, node, fetchedAt)));
    fetched += fresh.length;
    for (const node of fresh) {
      if (spec.orderedAt(node) > watermark) watermark = spec.orderedAt(node);
    }
    if (fresh.length < nodes.length || !pageInfo.hasNextPage) break;
    after = pageInfo.endCursor;
  }

  await store.writeState(SOURCE, spec.stream, stateKey(repo), {
    repo,
    watermark: watermark || (firstSince ?? now()).toISOString(),
    lastRunAt: now().toISOString(),
    ...(firstSince ? { since: firstSince.toISOString() } : {}),
    schemaVersion: RAW_SCHEMA_VERSION,
  } satisfies Watermark);
  options.log?.(
    `${repo} ${spec.stream}: ${fetched} in ${pages} page(s)${current ? '' : ' (full history)'}, ${remaining} GraphQL points left`,
  );
  return { repo, stream: spec.stream, fetched, pages, watermark };
}

function toRecord<N>(spec: StreamSpec<N>, repo: string, node: N, fetchedAt: string): RawRecord<N> {
  return {
    source: SOURCE,
    stream: spec.stream,
    id: spec.recordId(repo, node),
    fetchedAt,
    schemaVersion: RAW_SCHEMA_VERSION,
    payload: node,
  };
}
