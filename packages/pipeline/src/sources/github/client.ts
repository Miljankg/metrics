import {
  PULL_REQUESTS_QUERY,
  type PullRequestsPage,
  RELEASES_QUERY,
  type ReleasesPage,
} from './query.ts';

export interface GithubClientOptions {
  token: string;
  fetch?: typeof fetch;
  /** GraphQL endpoint. */
  endpoint?: string;
  /** REST base URL. */
  restBase?: string;
  /** Waits between retries; injectable for tests. */
  sleep?: (ms: number) => Promise<void>;
}

/** GitHub answers heavy GraphQL pages with gateway errors now and then; those are retried. */
const RETRY_STATUS = new Set([502, 503, 504]);
const RETRY_DELAYS_MS = [2_000, 5_000, 15_000];

type WithRepository<T extends { repository: unknown }> = T & {
  repository: NonNullable<T['repository']>;
};

/** A REST response with the REST rate limit left after it (`x-ratelimit-remaining`). */
export interface RestResponse<T> {
  data: T;
  remaining: number;
}

/** Minimal GitHub GraphQL and REST client over fetch; errors name what they concern. */
export class GithubClient {
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;
  private readonly endpoint: string;
  private readonly restBase: string;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: GithubClientOptions) {
    this.token = options.token;
    this.fetchImpl = options.fetch ?? fetch;
    this.endpoint = options.endpoint ?? 'https://api.github.com/graphql';
    this.restBase = options.restBase ?? 'https://api.github.com';
    this.sleep = options.sleep ?? ((ms) => new Promise((done) => setTimeout(done, ms)));
  }

  /** 25 per page: with comments and reviews nested, 50 large PRs can exceed GitHub's 10 s limit. */
  pullRequestsPage(repo: string, after: string | null, first = 25) {
    return this.page<PullRequestsPage>(PULL_REQUESTS_QUERY, repo, after, first);
  }

  releasesPage(repo: string, after: string | null, first = 100) {
    return this.page<ReleasesPage>(RELEASES_QUERY, repo, after, first);
  }

  private async page<T extends { repository: unknown }>(
    query: string,
    repo: string,
    after: string | null,
    first: number,
  ): Promise<WithRepository<T>> {
    const [owner, name] = repo.split('/');
    const data = await this.graphql<T>(query, { owner, name, first, after }, repo);
    if (!data.repository) {
      throw new Error(`Repository ${repo} not found or not readable with this token`);
    }
    return data as WithRepository<T>;
  }

  /** One GraphQL request; `subject` (a repository, an organization) names it in errors. */
  async graphql<T>(query: string, variables: Record<string, unknown>, subject: string): Promise<T> {
    const response = await this.send(this.endpoint, subject, {
      method: 'POST',
      body: JSON.stringify({ query, variables }),
    });
    const body = (await response.json()) as { data?: T; errors?: { message: string }[] };
    if (body.errors?.length) {
      throw new Error(
        `GitHub GraphQL error for ${subject}: ${body.errors.map((e) => e.message).join('; ')}`,
      );
    }
    if (!body.data) throw new Error(`GitHub GraphQL returned no data for ${subject}`);
    return body.data;
  }

  /** One REST GET, e.g. `/repos/o/r/actions/runs/1/jobs?per_page=100` (M9: Actions are REST-only). */
  async rest<T>(path: string, subject: string): Promise<RestResponse<T>> {
    const response = await this.send(`${this.restBase}${path}`, subject, {
      method: 'GET',
      headers: { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
    });
    const remaining = Number(response.headers.get('x-ratelimit-remaining') ?? Number.NaN);
    return { data: (await response.json()) as T, remaining };
  }

  /** Sends a request with the token, retrying gateway errors; throws on any other failure. */
  private async send(
    url: string,
    subject: string,
    init: { method: string; body?: string; headers?: Record<string, string> },
  ): Promise<Response> {
    const request = () =>
      this.fetchImpl(url, {
        method: init.method,
        headers: {
          authorization: `bearer ${this.token}`,
          'content-type': 'application/json',
          'user-agent': 'metrics-collector',
          ...init.headers,
        },
        ...(init.body === undefined ? {} : { body: init.body }),
      });
    let response = await request();
    for (const delay of RETRY_DELAYS_MS) {
      if (!RETRY_STATUS.has(response.status)) break;
      await this.sleep(delay);
      response = await request();
    }
    if (!response.ok) {
      // Gateway errors come with a full HTML page; keep the message short.
      const text = (await response.text()).slice(0, 200);
      throw new Error(`GitHub API ${response.status} for ${subject}: ${text}`);
    }
    return response;
  }
}
