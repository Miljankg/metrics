import {
  PULL_REQUESTS_QUERY,
  type PullRequestsPage,
  RELEASES_QUERY,
  type ReleasesPage,
} from './query.ts';

export interface GithubClientOptions {
  token: string;
  fetch?: typeof fetch;
  endpoint?: string;
}

type WithRepository<T extends { repository: unknown }> = T & {
  repository: NonNullable<T['repository']>;
};

/** Minimal GitHub GraphQL client over fetch; errors name the repository they concern. */
export class GithubClient {
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;
  private readonly endpoint: string;

  constructor(options: GithubClientOptions) {
    this.token = options.token;
    this.fetchImpl = options.fetch ?? fetch;
    this.endpoint = options.endpoint ?? 'https://api.github.com/graphql';
  }

  pullRequestsPage(repo: string, after: string | null, first = 50) {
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
    const response = await this.fetchImpl(this.endpoint, {
      method: 'POST',
      headers: {
        authorization: `bearer ${this.token}`,
        'content-type': 'application/json',
        'user-agent': 'metrics-collector',
      },
      body: JSON.stringify({ query, variables: { owner, name, first, after } }),
    });
    if (!response.ok) {
      throw new Error(`GitHub API ${response.status} for ${repo}: ${await response.text()}`);
    }
    const body = (await response.json()) as { data?: T; errors?: { message: string }[] };
    if (body.errors?.length) {
      throw new Error(
        `GitHub GraphQL error for ${repo}: ${body.errors.map((e) => e.message).join('; ')}`,
      );
    }
    if (!body.data?.repository) {
      throw new Error(`Repository ${repo} not found or not readable with this token`);
    }
    return body.data as WithRepository<T>;
  }
}
